import { randomUUID } from "node:crypto";
import { and, eq, inArray, max, notExists, sql } from "drizzle-orm";
import { Effect } from "effect";
import { Database } from "../db/database.ts";
import * as t from "../db/schema.ts";
import { enqueue } from "../outbox/outbox.ts";
import type { AssembledElection, AssembledParty } from "./assemble.ts";
import { LAST_OLD_REPORT_YEAR, LICENCE_NOTE, PUBLISHER, STATE_CODE } from "./elections.ts";
import { IngestError } from "./errors.ts";
import { checkSameParty, isMisspelt } from "./party-identity.ts";

export interface ArchivedSourceFile {
  readonly title: string;
  readonly fileName: string;
  readonly downloadUrl: string;
  readonly mediaType: string;
  readonly sha256: string;
  readonly byteSize: number;
  readonly storageKey: string;
}

export interface IngestSummary {
  readonly electionId: string;
  readonly constituencies: number;
  readonly candidates: number;
  readonly parties: number;
  readonly sourceDocuments: number;
}

export interface AssembledSegmentVote {
  readonly candidateIndex: number | null;
  readonly candidateNameEn: string;
  readonly evmVotes: number;
  readonly sourceRow: number;
}

export interface AssembledSegment {
  readonly constituencyNumber: number;
  readonly acNumber: number;
  readonly acNameEn: string;
  readonly electors: number | null;
  readonly notaVotes: number | null;
  readonly sourceSheet: string | null;
  readonly sourceRow: number;
  readonly sourcePage: number | null;
  readonly votes: readonly AssembledSegmentVote[];
}

export interface StoredElection {
  readonly id: string;
  readonly house: "assembly" | "lok_sabha";
  readonly kind: "general" | "bye";
  readonly year: number;
  readonly termElectionId: string | null;
  readonly landingUrl: string;
  readonly nameEn: string;
}

export interface StoreInput {
  readonly election: StoredElection;
  readonly files: readonly ArchivedSourceFile[];
  readonly resultsFile: ArchivedSourceFile;
  readonly partiesFile: ArchivedSourceFile;
  readonly assembled: AssembledElection;
  readonly segments?: {
    readonly file: ArchivedSourceFile;
    readonly rows: readonly AssembledSegment[];
  };
  readonly seatFiles?: ReadonlyMap<number, ArchivedSourceFile>;
  readonly partyFiles?: ReadonlyMap<string, ArchivedSourceFile>;
}

const sourceRow = (
  file: ArchivedSourceFile,
  landingUrl: string,
  retrievedAt: Date,
): typeof t.sourceDocument.$inferInsert => ({
  publisher: PUBLISHER,
  title: file.title,
  landingUrl,
  downloadUrl: file.downloadUrl,
  fileName: file.fileName,
  mediaType: file.mediaType,
  sha256: file.sha256,
  byteSize: file.byteSize,
  storageKey: file.storageKey,
  licenceNote: LICENCE_NOTE,
  retrievedAt,
});

export const storeElection = (input: StoreInput) =>
  Effect.gen(function* () {
    const { election, assembled } = input;
    const db = yield* Database;
    const retrievedAt = new Date();
    return yield* db.transaction((tx) =>
      Effect.gen(function* () {
        if (election.kind === "bye") {
          if (election.termElectionId === null) {
            return yield* new IngestError({
              message: `${election.id}: a bye-election needs a term election`,
            });
          }
          const [term] = yield* tx
            .select({ kind: t.election.kind, year: t.election.year })
            .from(t.election)
            .where(eq(t.election.id, election.termElectionId));
          if (term === undefined || term.kind !== "general") {
            return yield* new IngestError({
              message: `${election.id}: term election ${election.termElectionId} is not stored as a general election; ingest it first`,
            });
          }
          if (term.year > election.year) {
            return yield* new IngestError({
              message: `${election.id}: term election ${election.termElectionId} (${term.year}) is after the bye-election (${election.year})`,
            });
          }
          for (const constituency of assembled.constituencies) {
            const [seat] = yield* tx
              .select({ id: t.constituency.id })
              .from(t.constituency)
              .where(
                and(
                  eq(t.constituency.electionId, election.termElectionId),
                  eq(t.constituency.number, constituency.number),
                ),
              );
            if (seat === undefined) {
              return yield* new IngestError({
                message: `${election.id}: term election ${election.termElectionId} has no AC ${constituency.number}`,
              });
            }
            yield* tx
              .delete(t.assemblyVacancy)
              .where(
                and(
                  eq(t.assemblyVacancy.termElectionId, election.termElectionId),
                  eq(t.assemblyVacancy.constituencyNumber, constituency.number),
                ),
              );
          }
        } else if (election.termElectionId !== null) {
          return yield* new IngestError({
            message: `${election.id}: a general election has no term election`,
          });
        }

        const documentIds = new Map<string, string>();
        for (const file of input.files) {
          const [row] = yield* tx
            .insert(t.sourceDocument)
            .values(sourceRow(file, election.landingUrl, retrievedAt))
            .onConflictDoUpdate({
              target: t.sourceDocument.sha256,
              set: {
                publisher: PUBLISHER,
                title: file.title,
                landingUrl: election.landingUrl,
                downloadUrl: file.downloadUrl,
                fileName: file.fileName,
                mediaType: file.mediaType,
                byteSize: file.byteSize,
                storageKey: file.storageKey,
                licenceNote: LICENCE_NOTE,
                retrievedAt,
              },
            })
            .returning({ id: t.sourceDocument.id, sha256: t.sourceDocument.sha256 });
          if (row === undefined) {
            return yield* new IngestError({
              message: `source document upsert returned no row for ${file.fileName}`,
            });
          }
          documentIds.set(row.sha256, row.id);
        }

        const resultsId = documentIds.get(input.resultsFile.sha256);
        const partiesId = documentIds.get(input.partiesFile.sha256);
        if (resultsId === undefined || partiesId === undefined) {
          return yield* new IngestError({
            message: "the results file or the parties file is not among the files given",
          });
        }

        const seatDocumentIds = new Map<number, string>();
        for (const [number, file] of input.seatFiles ?? []) {
          const id = documentIds.get(file.sha256);
          if (id === undefined) {
            return yield* new IngestError({
              message: `the file for constituency ${number} is not among the files given`,
            });
          }
          seatDocumentIds.set(number, id);
        }

        const previous = yield* tx
          .select({ candidateId: t.candidacy.candidateId })
          .from(t.candidacy)
          .where(eq(t.candidacy.electionId, election.id));
        const previousCandidateIds = [...new Set(previous.map((row) => row.candidateId))];

        yield* tx.delete(t.candidacy).where(eq(t.candidacy.electionId, election.id));
        if (previousCandidateIds.length > 0) {
          const stillUsed = yield* tx
            .select({ candidateId: t.candidacy.candidateId })
            .from(t.candidacy)
            .where(inArray(t.candidacy.candidateId, previousCandidateIds));
          const used = new Set(stillUsed.map((row) => row.candidateId));
          const orphanIds = previousCandidateIds.filter((id) => !used.has(id));
          if (orphanIds.length > 0) {
            yield* tx.delete(t.candidate).where(inArray(t.candidate.id, orphanIds));
          }
        }
        yield* tx.delete(t.constituency).where(eq(t.constituency.electionId, election.id));

        const electionValues = {
          house: election.house,
          kind: election.kind,
          stateCode: STATE_CODE,
          year: election.year,
          termElectionId: election.termElectionId,
          nameEn: election.nameEn,
          nameTa: null,
          sourceDocumentId: resultsId,
        };
        yield* tx
          .insert(t.election)
          .values({ id: election.id, ...electionValues })
          .onConflictDoUpdate({ target: t.election.id, set: electionValues });

        const upsertParty = (party: AssembledParty, sourceDocumentId: string) =>
          Effect.gen(function* () {
            const printed = {
              abbreviation: party.abbreviation,
              nameEn: party.nameEn,
              sourceDocumentId,
              sourceSheet: party.sourceSheet,
              sourceRow: party.sourceRow,
              sourcePage: party.sourcePage,
            };
            const [existing] = yield* tx
              .select({ id: t.party.id, nameEn: t.party.nameEn })
              .from(t.party)
              .where(eq(t.party.key, party.key));
            if (existing !== undefined) {
              yield* Effect.try({
                try: () => checkSameParty(party.key, existing.nameEn, party.nameEn),
                catch: (cause) =>
                  cause instanceof IngestError
                    ? cause
                    : new IngestError({ message: String(cause) }),
              });
              if (election.kind === "general" && !isMisspelt(party.nameEn)) {
                const [used] = yield* tx
                  .select({ latestYear: max(t.election.year) })
                  .from(t.candidacy)
                  .innerJoin(t.election, eq(t.election.id, t.candidacy.electionId))
                  .where(eq(t.candidacy.partyId, existing.id));
                const latestYear = used?.latestYear ?? 0;
                const isLaterReport =
                  latestYear <= LAST_OLD_REPORT_YEAR && latestYear < election.year;
                if (isLaterReport || isMisspelt(existing.nameEn)) {
                  yield* tx.update(t.party).set(printed).where(eq(t.party.id, existing.id));
                }
              }
              return existing.id;
            }
            const [row] = yield* tx
              .insert(t.party)
              .values({ key: party.key, nameTa: null, ...printed })
              .returning({ id: t.party.id });
            return row?.id ?? null;
          });

        const partyIds = new Map<string, string>();
        for (const party of assembled.parties) {
          const ownFile = input.partyFiles?.get(party.key);
          const id = yield* upsertParty(
            party,
            (ownFile === undefined ? undefined : documentIds.get(ownFile.sha256)) ?? partiesId,
          );
          if (id === null) {
            return yield* new IngestError({
              message: `party upsert returned no row for ${party.key}`,
            });
          }
          partyIds.set(party.key, id);
        }

        const insertedConstituencies = yield* tx
          .insert(t.constituency)
          .values(
            assembled.constituencies.map((constituency) => ({
              electionId: election.id,
              number: constituency.number,
              nameEn: constituency.nameEn,
              nameTa: null,
              reservation: constituency.reservation,
              districtEn: constituency.districtEn,
              districtTa: null,
              electors: constituency.electors,
              notaVotes: constituency.notaVotes,
              sourceDocumentId: seatDocumentIds.get(constituency.number) ?? resultsId,
              sourceSheet: constituency.sourceSheet,
              sourceRow: constituency.sourceRow,
              sourcePage: constituency.sourcePage,
            })),
          )
          .returning({ id: t.constituency.id, number: t.constituency.number });
        const constituencyIds = new Map(insertedConstituencies.map((row) => [row.number, row.id]));

        let candidates = 0;
        const candidacyIds = new Map<number, readonly string[]>();
        for (const constituency of assembled.constituencies) {
          const constituencyId = constituencyIds.get(constituency.number);
          if (constituencyId === undefined) {
            return yield* new IngestError({
              message: `constituency ${constituency.number} insert returned no id`,
            });
          }
          const candidateRows: (typeof t.candidate.$inferInsert)[] = [];
          const candidacyRows: (typeof t.candidacy.$inferInsert & { id: string })[] = [];
          for (const candidate of constituency.candidates) {
            const candidateId = randomUUID();
            candidateRows.push({ id: candidateId, nameEn: candidate.nameEn, nameTa: null });
            let partyId: string | null = null;
            if (candidate.partyKey !== null) {
              const found = partyIds.get(candidate.partyKey);
              if (found === undefined) {
                return yield* new IngestError({
                  message: `AC ${constituency.number}: no party id for ${candidate.partyKey}`,
                });
              }
              partyId = found;
            }
            candidacyRows.push({
              id: randomUUID(),
              electionId: election.id,
              constituencyId,
              candidateId,
              partyId,
              status: "result",
              sex: candidate.sex,
              age: candidate.age,
              category: candidate.category,
              symbol: candidate.symbol,
              generalVotes: candidate.generalVotes,
              postalVotes: candidate.postalVotes,
              totalVotes: candidate.totalVotes,
              rank: candidate.rank,
              isWinner: candidate.isWinner,
              sourceDocumentId: seatDocumentIds.get(constituency.number) ?? resultsId,
              sourceSheet: candidate.sourceSheet,
              sourceRow: candidate.sourceRow,
              sourcePage: candidate.sourcePage,
            });
          }
          yield* tx.insert(t.candidate).values(candidateRows);
          yield* tx.insert(t.candidacy).values(candidacyRows);
          candidates += candidacyRows.length;
          candidacyIds.set(
            constituency.number,
            candidacyRows.map((row) => row.id),
          );
        }

        if (input.segments !== undefined) {
          const segmentsId = documentIds.get(input.segments.file.sha256);
          if (segmentsId === undefined) {
            return yield* new IngestError({
              message: "the segments file is not among the files given",
            });
          }
          for (const segment of input.segments.rows) {
            const constituencyId = constituencyIds.get(segment.constituencyNumber);
            const seatCandidacies = candidacyIds.get(segment.constituencyNumber);
            if (constituencyId === undefined || seatCandidacies === undefined) {
              return yield* new IngestError({
                message: `AC ${segment.acNumber}: no constituency ${segment.constituencyNumber}`,
              });
            }
            const [row] = yield* tx
              .insert(t.assemblySegment)
              .values({
                constituencyId,
                acNumber: segment.acNumber,
                acNameEn: segment.acNameEn,
                electors: segment.electors,
                notaVotes: segment.notaVotes,
                sourceDocumentId: seatDocumentIds.get(segment.constituencyNumber) ?? segmentsId,
                sourceSheet: segment.sourceSheet,
                sourceRow: segment.sourceRow,
                sourcePage: segment.sourcePage,
              })
              .returning({ id: t.assemblySegment.id });
            if (row === undefined) {
              return yield* new IngestError({
                message: `AC ${segment.acNumber}: segment insert returned no row`,
              });
            }
            yield* tx.insert(t.assemblySegmentVote).values(
              segment.votes.map((vote) => ({
                segmentId: row.id,
                sourceRow: vote.sourceRow,
                candidacyId:
                  vote.candidateIndex === null
                    ? null
                    : (seatCandidacies[vote.candidateIndex] ?? null),
                candidateNameEn: vote.candidateNameEn,
                evmVotes: vote.evmVotes,
              })),
            );
          }
        }

        yield* tx.delete(t.party).where(
          notExists(
            tx
              .select({ one: sql`1` })
              .from(t.candidacy)
              .where(eq(t.candidacy.partyId, t.party.id)),
          ),
        );

        yield* enqueue("results.stored", { electionId: election.id });

        const summary: IngestSummary = {
          electionId: election.id,
          constituencies: assembled.constituencies.length,
          candidates,
          parties: assembled.parties.length,
          sourceDocuments: documentIds.size,
        };
        return summary;
      }),
    );
  });
