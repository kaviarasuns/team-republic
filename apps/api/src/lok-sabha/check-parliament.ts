import { NodeRuntime } from "@effect/platform-node";
import { and, eq } from "drizzle-orm";
import { Effect, Layer } from "effect";
import { parseCli, rejectUnknownFlags } from "../cli.ts";
import { Database, DatabaseLive } from "../db/database.ts";
import * as t from "../db/schema.ts";
import { parseSync } from "../ingest/eci-files.ts";
import { STATE_CODE, STATE_NAME } from "../ingest/elections.ts";
import { IngestError } from "../ingest/errors.ts";
import { fetchBytes } from "../photos/fetch.ts";
import { sha256Of } from "../photos/store-photo.ts";
import { ObjectStorage, ObjectStorageLive } from "../storage/object-storage.ts";
import { LOK_SABHA_ELECTION, LOK_SABHA_SEATS } from "./election.ts";
import { matchMembers, parseMemberList, SITTING } from "./parliament.ts";

const PUBLISHER = "Lok Sabha Secretariat";
const LANDING_URL = "https://sansad.in/ls/members";
const LIST_URL = `https://sansad.in/api_ls/member?loksabha=${LOK_SABHA_ELECTION.lokSabha}&state=${encodeURIComponent(STATE_NAME)}&page=1&size=200&locale=en`;
const USER_AGENT = "TeamRepublicMpCheck/0.1";
const LICENCE_NOTE =
  "Member list published by Parliament on sansad.in. Only each member's number, name, party, " +
  "constituency and status are kept; the addresses, phone numbers and family details in the " +
  "response are never stored. Reuse terms are not verified. See data-sources.md.";

const toIngestError = (cause: unknown) =>
  cause instanceof IngestError
    ? cause
    : new IngestError({ message: cause instanceof Error ? cause.message : String(cause) });

export const checkParliament = Effect.gen(function* () {
  const db = yield* Database;
  const storage = yield* ObjectStorage;
  const seats = yield* db
    .select({
      number: t.constituency.number,
      constituency: t.constituency.nameEn,
      winner: t.candidate.nameEn,
    })
    .from(t.constituency)
    .innerJoin(
      t.candidacy,
      and(eq(t.candidacy.constituencyId, t.constituency.id), eq(t.candidacy.isWinner, true)),
    )
    .innerJoin(t.candidate, eq(t.candidate.id, t.candidacy.candidateId))
    .where(eq(t.constituency.electionId, LOK_SABHA_ELECTION.id));
  if (seats.length !== LOK_SABHA_SEATS) {
    return yield* new IngestError({
      message: `${LOK_SABHA_ELECTION.id} has ${seats.length} stored winners; run ingest:lok-sabha first`,
    });
  }

  const bytes = yield* fetchBytes(LIST_URL, "application/json", USER_AGENT).pipe(
    Effect.mapError(toIngestError),
  );
  const checkedAt = new Date();
  const members = yield* parseSync(() =>
    matchMembers(
      parseMemberList(JSON.parse(new TextDecoder().decode(bytes)), STATE_NAME),
      seats.map(({ number, constituency, winner }) => ({
        number,
        constituency: constituency ?? "",
        winner: winner ?? "",
      })),
    ),
  );

  const kept = new TextEncoder().encode(
    `${JSON.stringify(
      [...members]
        .sort(
          (a, b) => a.constituencyNumber - b.constituencyNumber || a.memberNumber - b.memberNumber,
        )
        .map(({ memberNumber, name, party, constituency, status }) => ({
          memberNumber,
          name,
          party,
          constituency,
          status,
        })),
      null,
      2,
    )}\n`,
  );
  const sha256 = sha256Of(kept);
  const storageKey = `parliament/tn-ls${LOK_SABHA_ELECTION.lokSabha}/${sha256}.json`;
  yield* Effect.gen(function* () {
    if (yield* storage.exists(storageKey)) return;
    yield* storage.put({ key: storageKey, body: kept, contentType: "application/json", sha256 });
  }).pipe(
    Effect.mapError(
      (error) => new IngestError({ message: `archive ${error.key}: ${String(error.cause)}` }),
    ),
  );

  yield* db.transaction((tx) =>
    Effect.gen(function* () {
      const document = {
        publisher: PUBLISHER,
        title: `Members of the ${LOK_SABHA_ELECTION.lokSabha}th Lok Sabha, ${STATE_NAME}`,
        landingUrl: LANDING_URL,
        downloadUrl: LIST_URL,
        fileName: `lok-sabha-${LOK_SABHA_ELECTION.lokSabha}-tamil-nadu.json`,
        mediaType: "application/json",
        byteSize: kept.byteLength,
        storageKey,
        licenceNote: LICENCE_NOTE,
        retrievedAt: checkedAt,
      };
      const [source] = yield* tx
        .insert(t.sourceDocument)
        .values({ ...document, sha256 })
        .onConflictDoUpdate({ target: t.sourceDocument.sha256, set: document })
        .returning({ id: t.sourceDocument.id });
      if (source === undefined) {
        return yield* new IngestError({ message: "source document upsert returned no row" });
      }
      yield* tx
        .delete(t.parliamentMember)
        .where(
          and(
            eq(t.parliamentMember.stateCode, STATE_CODE),
            eq(t.parliamentMember.lokSabha, LOK_SABHA_ELECTION.lokSabha),
          ),
        );
      yield* tx.insert(t.parliamentMember).values(
        members.map((member) => ({
          stateCode: STATE_CODE,
          lokSabha: LOK_SABHA_ELECTION.lokSabha,
          memberNumber: member.memberNumber,
          constituencyNumber: member.constituencyNumber,
          nameEn: member.name,
          partyAbbreviation: member.party,
          status: member.status,
          isElectionWinner: member.isElectionWinner,
          checkedAt,
          sourceDocumentId: source.id,
        })),
      );
    }),
  );

  const sitting = members.filter((member) => member.status === SITTING);
  const filled = new Set(sitting.map((member) => member.constituencyNumber));
  const summary = {
    sitting: sitting.length,
    vacant: seats.filter((seat) => !filled.has(seat.number)).map((seat) => seat.constituency),
    notTheElectionWinner: sitting
      .filter((member) => !member.isElectionWinner)
      .map((member) => `${member.constituency}: ${member.name}`),
  };
  yield* Effect.logInfo("MPs checked against Parliament's list", summary);
  return summary;
});

export const USAGE = `Usage: pnpm --filter @team-republic/api mps:check

Reads Parliament's list of Lok Sabha members and records who holds each of
Tamil Nadu's ${LOK_SABHA_SEATS} seats today, and when that was checked. A seat whose member died
or resigned shows as vacant. Run it every week. If the list cannot be read or
a seat is missing from it, nothing changes and the site keeps the older date.

Options:
  -h, --help  show this help`;

if (import.meta.main) {
  const parsed = parseCli(USAGE, (args) => {
    rejectUnknownFlags(args, []);
    if (args.length > 0) throw new Error("mps:check takes no arguments");
    return {};
  });
  if (parsed !== null) {
    checkParliament.pipe(
      Effect.provide(Layer.mergeAll(DatabaseLive, ObjectStorageLive)),
      NodeRuntime.runMain,
    );
  }
}
