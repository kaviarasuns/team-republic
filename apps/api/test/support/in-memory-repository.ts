import { Effect, Layer } from "effect";
import type { EciEntryRow, PhotoReportInput } from "../../src/photos/repository.ts";
import { PhotoRepository } from "../../src/photos/repository.ts";
import type { PhotoRecord } from "../../src/photos/selection.ts";
import {
  type AffidavitRow,
  type CandidacyRow,
  type ConstituencyRow,
  type ElectionRow,
  ElectionRepository,
} from "../../src/elections/repository.ts";

export interface InMemoryData {
  readonly elections: ReadonlyArray<ElectionRow>;
  readonly constituencies: ReadonlyArray<ConstituencyRow>;
  readonly candidacies: ReadonlyArray<CandidacyRow>;
  readonly affidavits?: ReadonlyMap<string, AffidavitRow>;
  readonly photos?: ReadonlyArray<PhotoRecord>;
  readonly eciEntries?: ReadonlyArray<EciEntryRow>;
  /** Receives every report, for assertions. */
  readonly reports?: PhotoReportInput[];
}

/**
 * In-memory photo store. Reporting a photo hides it in this layer's own copy,
 * so a test can report and then read the result back.
 */
export const inMemoryPhotoRepository = (data: InMemoryData) => {
  const photos = new Map((data.photos ?? []).map((photo) => [photo.id, photo]));
  const candidacyOf = new Map(data.candidacies.map((row) => [row.candidacyId, row]));
  const yearOf = new Map(data.elections.map((election) => [election.id, election.year]));
  return Layer.succeed(
    PhotoRepository,
    PhotoRepository.of({
      listForCandidacies: (ids) =>
        Effect.sync(() => [...photos.values()].filter((photo) => ids.includes(photo.candidacyId))),
      findPhoto: (id) => Effect.sync(() => photos.get(id) ?? null),
      findEciEntries: (ids) =>
        Effect.sync(() =>
          (data.eciEntries ?? []).filter((entry) => ids.includes(entry.candidacyId)),
        ),
      listCreditRows: Effect.sync(() =>
        [...photos.values()]
          .filter((photo) => photo.takedownStatus === "none" && photo.reviewStatus !== "rejected")
          .flatMap((photo) => {
            const row = candidacyOf.get(photo.candidacyId);
            if (row === undefined) return [];
            return [
              {
                ...photo,
                candidateId: row.candidateId,
                candidateNameEn: row.candidateNameEn,
                candidateNameTa: row.candidateNameTa,
                electionYear: yearOf.get(row.electionId) ?? 0,
              },
            ];
          }),
      ),
      reportPhoto: (input) =>
        Effect.sync(() => {
          const photo = photos.get(input.photoId);
          if (photo === undefined) return false;
          data.reports?.push(input);
          photos.set(photo.id, { ...photo, takedownStatus: "hidden" });
          return true;
        }),
    }),
  );
};

/** The election repository plus the photo repository over the same data. */
export const inMemoryRepository = (data: InMemoryData) =>
  Layer.merge(electionRepository(data), inMemoryPhotoRepository(data));

const electionRepository = (data: InMemoryData) =>
  Layer.succeed(
    ElectionRepository,
    ElectionRepository.of({
      listElections: Effect.sync(() => [...data.elections].sort((a, b) => b.year - a.year)),
      latestGeneralElection: Effect.sync(
        () =>
          [...data.elections]
            .filter((e) => e.kind === "general")
            .sort((a, b) => b.year - a.year)[0] ?? null,
      ),
      findElection: (id) => Effect.sync(() => data.elections.find((e) => e.id === id) ?? null),
      listConstituencies: (electionId) =>
        Effect.sync(() => data.constituencies.filter((c) => c.electionId === electionId)),
      findConstituency: (id) =>
        Effect.sync(() => data.constituencies.find((c) => c.id === id) ?? null),
      listByeElectionSeats: (termElectionId, number) =>
        Effect.sync(() =>
          data.elections
            .filter((e) => e.kind === "bye" && e.termElectionId === termElectionId)
            .sort((a, b) => a.id.localeCompare(b.id))
            .flatMap((election) =>
              data.constituencies
                .filter((c) => c.electionId === election.id && c.number === number)
                .map((constituency) => ({ election, constituency })),
            ),
        ),
      listElectionCandidacies: (electionId) =>
        Effect.sync(() => data.candidacies.filter((c) => c.electionId === electionId)),
      partySeatTotals: Effect.sync(() => {
        const general = new Set(
          data.elections.filter((e) => e.kind === "general").map((e) => e.id),
        );
        const totals = new Map<
          string,
          { party: NonNullable<CandidacyRow["party"]>; seats: number }
        >();
        for (const row of data.candidacies) {
          if (!row.isWinner || row.party === null || !general.has(row.electionId)) continue;
          const entry = totals.get(row.party.id) ?? { party: row.party, seats: 0 };
          totals.set(row.party.id, { ...entry, seats: entry.seats + 1 });
        }
        return [...totals.values()];
      }),
      listCandidacies: (constituencyId) =>
        Effect.sync(() => data.candidacies.filter((c) => c.constituencyId === constituencyId)),
      findCandidate: (id) =>
        Effect.sync(() => {
          const row = data.candidacies.find((c) => c.candidateId === id);
          return row === undefined
            ? null
            : { id: row.candidateId, nameEn: row.candidateNameEn, nameTa: row.candidateNameTa };
        }),
      listCandidaciesForCandidate: (candidateId) =>
        Effect.sync(() => data.candidacies.filter((c) => c.candidateId === candidateId)),
      findAffidavit: (candidacyId) => Effect.sync(() => data.affidavits?.get(candidacyId) ?? null),
    }),
  );
