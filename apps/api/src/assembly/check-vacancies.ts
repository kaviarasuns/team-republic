import { NodeRuntime } from "@effect/platform-node";
import { and, eq, or } from "drizzle-orm";
import { Effect, Layer } from "effect";
import { parseCli, rejectUnknownFlags } from "../cli.ts";
import { Database, DatabaseLive } from "../db/database.ts";
import * as t from "../db/schema.ts";
import { parseSync } from "../ingest/eci-files.ts";
import { CONSTITUENCY_COUNT } from "../ingest/elections.ts";
import { IngestError } from "../ingest/errors.ts";
import { storeExtract } from "../ingest/extract-document.ts";
import { fetchBytes } from "../photos/fetch.ts";
import { ObjectStorageLive } from "../storage/object-storage.ts";
import { parseVacancies, splitByHolder, type Vacancy } from "./vacancies.ts";

const TERM = { electionId: "tn-ae-2026", assembly: 17 };
const PAGE_URL = `https://assembly.tn.gov.in/${TERM.assembly}thassembly/members.php`;
const USER_AGENT = "TeamRepublicVacancyCheck/0.1";
const LICENCE_NOTE =
  "Members page of the Tamil Nadu Legislative Assembly. Only the vacancy notices are kept " +
  "(constituency, member, reason); the addresses and phone numbers on the page are never " +
  "stored. Reuse terms are not verified. See data-sources.md.";

const toIngestError = (cause: unknown) =>
  cause instanceof IngestError
    ? cause
    : new IngestError({ message: cause instanceof Error ? cause.message : String(cause) });

const latestWinners = Effect.gen(function* () {
  const db = yield* Database;
  const rows = yield* db
    .select({
      number: t.constituency.number,
      member: t.candidate.nameEn,
      kind: t.election.kind,
    })
    .from(t.candidacy)
    .innerJoin(t.constituency, eq(t.constituency.id, t.candidacy.constituencyId))
    .innerJoin(t.candidate, eq(t.candidate.id, t.candidacy.candidateId))
    .innerJoin(t.election, eq(t.election.id, t.candidacy.electionId))
    .where(
      and(
        eq(t.candidacy.isWinner, true),
        or(eq(t.election.id, TERM.electionId), eq(t.election.termElectionId, TERM.electionId)),
      ),
    )
    .orderBy(t.election.id);
  const holders = new Map<number, string>();
  for (const kind of ["general", "bye"]) {
    for (const row of rows) if (row.kind === kind) holders.set(row.number, row.member ?? "");
  }
  return [...holders].map(([number, member]) => ({ number, member }));
});

export const checkVacancies = Effect.gen(function* () {
  const db = yield* Database;
  const holders = yield* latestWinners;
  if (holders.length !== CONSTITUENCY_COUNT) {
    return yield* new IngestError({
      message: `${TERM.electionId} has ${holders.length} stored winners; run ingest:tn first`,
    });
  }
  const bytes = yield* fetchBytes(PAGE_URL, "text/html", USER_AGENT).pipe(
    Effect.mapError(toIngestError),
  );
  const checkedAt = new Date();
  const { current, filled } = yield* parseSync(() =>
    splitByHolder(parseVacancies(new TextDecoder().decode(bytes)), holders),
  );
  const sourceDocumentId = yield* storeExtract({
    publisher: "Tamil Nadu Legislative Assembly",
    title: "Vacancies among the Members of the Tamil Nadu Legislative Assembly",
    landingUrl: PAGE_URL,
    downloadUrl: PAGE_URL,
    fileName: `tn-assembly-${TERM.assembly}-vacancies.json`,
    folder: `assembly/tn-${TERM.assembly}`,
    licenceNote: LICENCE_NOTE,
    retrievedAt: checkedAt,
    kept: [...current, ...filled].sort((a, b) => a.constituencyNumber - b.constituencyNumber),
  });
  yield* db.transaction((tx) =>
    Effect.gen(function* () {
      yield* tx
        .delete(t.assemblyVacancy)
        .where(eq(t.assemblyVacancy.termElectionId, TERM.electionId));
      if (current.length === 0) return;
      yield* tx.insert(t.assemblyVacancy).values(
        current.map((vacancy) => ({
          termElectionId: TERM.electionId,
          constituencyNumber: vacancy.constituencyNumber,
          memberEn: vacancy.member,
          reason: vacancy.reason,
          checkedAt,
          sourceDocumentId,
        })),
      );
    }),
  );
  const seat = (vacancy: Vacancy) => `${vacancy.constituencyNumber} ${vacancy.constituency}`;
  const summary = {
    vacant: current.map((vacancy) => `${seat(vacancy)}: ${vacancy.member} ${vacancy.reason}`),
    noticeForSomeoneElse: filled.map((vacancy) => `${seat(vacancy)}: ${vacancy.member}`),
  };
  yield* Effect.logInfo("Vacant Assembly seats checked", summary);
  return summary;
});

export const USAGE = `Usage: pnpm --filter @team-republic/api vacancies:check

Reads the Tamil Nadu Legislative Assembly's members page and records which
seats are vacant, and why. Run it every week. A notice about anyone but the
latest stored winner of a seat is reported and not shown: a bye-election has
filled the seat since. If the page cannot be read, or its rows and notices
disagree, nothing changes.

Options:
  -h, --help  show this help`;

if (import.meta.main) {
  const parsed = parseCli(USAGE, (args) => {
    rejectUnknownFlags(args, []);
    if (args.length > 0) throw new Error("vacancies:check takes no arguments");
    return {};
  });
  if (parsed !== null) {
    checkVacancies.pipe(
      Effect.provide(Layer.mergeAll(DatabaseLive, ObjectStorageLive)),
      NodeRuntime.runMain,
    );
  }
}
