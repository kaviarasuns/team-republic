import { and, eq } from "drizzle-orm";
import { Effect } from "effect";
import { Database } from "../db/database.ts";
import * as t from "../db/schema.ts";
import { archive, downloadReports, parseSync, pick } from "../ingest/eci-files.ts";
import { XLSX_MIME } from "../ingest/elections.ts";
import { IngestError } from "../ingest/errors.ts";
import { storeElection } from "../ingest/store.ts";
import { assembleCard, assembleWorkbookResult } from "./assemble-bye-election.ts";
import { type LokSabhaByeElection, WORKBOOK } from "./bye-elections.ts";
import type { OldFile } from "./election.ts";
import { readByeCard } from "./read-bye-card.ts";
import { readByeWorkbook } from "./read-bye-workbook.ts";
import { readNamedSheet, readOnlySheet } from "./spreadsheet.ts";

const download = (id: string, { listing, fileName }: OldFile) =>
  downloadReports(id, listing, [fileName], "file").pipe(
    Effect.flatMap(({ downloaded }) => parseSync(() => pick(downloaded, fileName))),
  );

const termSeat = (election: LokSabhaByeElection) =>
  Effect.gen(function* () {
    const db = yield* Database;
    const [seat] = yield* db
      .select({ nameEn: t.constituency.nameEn })
      .from(t.constituency)
      .where(
        and(
          eq(t.constituency.electionId, election.termElectionId),
          eq(t.constituency.number, election.seatNumber),
        ),
      );
    if (seat === undefined) {
      return yield* new IngestError({
        message: `${election.id}: ${election.termElectionId} is not stored; ingest it first`,
      });
    }
    const parties = yield* db
      .selectDistinct({
        key: t.party.key,
        abbreviation: t.party.abbreviation,
        nameEn: t.party.nameEn,
      })
      .from(t.candidacy)
      .innerJoin(t.party, eq(t.party.id, t.candidacy.partyId))
      .where(eq(t.candidacy.electionId, election.termElectionId));
    return { nameEn: seat.nameEn, parties };
  });

const readResult = (election: LokSabhaByeElection) =>
  Effect.gen(function* () {
    const { parties } = yield* termSeat(election);
    if (election.source === "card") {
      const file = yield* download(election.id, election.file);
      const { assembled, segments } = yield* parseSync(() =>
        assembleCard(
          election,
          readByeCard(readOnlySheet(file.bytes, file.report.fileName), election),
          parties,
        ),
      );
      return { file, landingUrl: election.landingUrl, assembled, segments };
    }
    const file = yield* download(election.id, WORKBOOK.file);
    const assembled = yield* parseSync(() => {
      const results = readByeWorkbook(
        readNamedSheet(file.bytes, file.report.fileName, WORKBOOK.sheet),
      );
      const result = results.find((entry) => entry.election.id === election.id);
      if (result === undefined) {
        throw new IngestError({ message: `${election.id} is not in the workbook` });
      }
      return assembleWorkbookResult(result, WORKBOOK.sheet, parties);
    });
    return {
      file,
      landingUrl: WORKBOOK.landingUrl,
      assembled,
      segments: null,
    };
  });

export const importLokSabhaByeElection = (election: LokSabhaByeElection) =>
  Effect.gen(function* () {
    const { file, landingUrl, assembled, segments } = yield* readResult(election);
    const term = yield* termSeat(election);
    const [seat] = assembled.constituencies;
    if (seat === undefined || term.nameEn?.toLowerCase() !== seat.nameEn.toLowerCase()) {
      return yield* new IngestError({
        message: `${election.id}: seat ${election.seatNumber} is ${term.nameEn} in ${election.termElectionId}, ${seat?.nameEn} here`,
      });
    }
    const archived = yield* archive(election.id, file.report, file.bytes, XLSX_MIME);
    const stored = yield* storeElection({
      election: {
        id: election.id,
        house: "lok_sabha",
        kind: "bye",
        year: election.year,
        termElectionId: election.termElectionId,
        landingUrl,
        nameEn: `Bye-election to Lok Sabha ${election.year}`,
      },
      files: [archived],
      resultsFile: archived,
      partiesFile: archived,
      assembled,
      ...(segments === null ? {} : { segments: { file: archived, rows: segments } }),
    });
    yield* Effect.logInfo("Lok Sabha bye-election stored", stored);
    return stored;
  });
