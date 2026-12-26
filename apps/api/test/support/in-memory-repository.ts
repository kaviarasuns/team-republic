import { firstElectionOn2008Boundaries } from "../../src/lok-sabha/election.ts";
import { Effect, Layer } from "effect";
import type { EciEntryRow, PhotoReportInput } from "../../src/photos/repository.ts";
import { PhotoRepository } from "../../src/photos/repository.ts";
import type { PhotoRecord } from "../../src/photos/selection.ts";
import { groupBy } from "../../src/elections/party-record.ts";
import {
  type AffidavitRow,
  type CandidacyRow,
  type ConstituencyRow,
  type DistrictSeatRow,
  type ElectionRow,
  ElectionRepository,
  type ParliamentMemberRow,
  type PartyRow,
  type SeatWinnerRow,
  type SegmentRow,
  type VacancyRow,
} from "../../src/elections/repository.ts";

export interface InMemoryData {
  readonly elections: ReadonlyArray<ElectionRow>;
  readonly constituencies: ReadonlyArray<ConstituencyRow>;
  readonly candidacies: ReadonlyArray<CandidacyRow>;
  readonly electors?: ReadonlyMap<string, number>;
  readonly districtSeats?: ReadonlyArray<DistrictSeatRow>;
  readonly vacancies?: ReadonlyArray<VacancyRow>;
  readonly members?: ReadonlyArray<ParliamentMemberRow>;
  readonly segments?: ReadonlyMap<string, ReadonlyArray<SegmentRow>>;
  readonly affidavits?: ReadonlyMap<string, AffidavitRow>;
  readonly photos?: ReadonlyArray<PhotoRecord>;
  readonly eciEntries?: ReadonlyArray<EciEntryRow>;
  readonly reports?: PhotoReportInput[];
}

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

export const inMemoryRepository = (data: InMemoryData) =>
  Layer.merge(electionRepository(data), inMemoryPhotoRepository(data));

const identified = (party: PartyRow) => ({ ...party, key: `abbr:${party.abbreviation}` });

const votesIn = (data: InMemoryData, isCounted: (row: CandidacyRow) => boolean): number =>
  data.candidacies.filter(isCounted).reduce((sum, row) => sum + row.totalVotes, 0);

const seatWinners = (
  data: InMemoryData,
  isIncluded: (election: ElectionRow) => boolean,
): ReadonlyArray<SeatWinnerRow> =>
  data.elections.filter(isIncluded).flatMap((election) =>
    data.constituencies
      .filter((c) => c.electionId === election.id)
      .flatMap((constituency) =>
        data.candidacies
          .filter((row) => row.constituencyId === constituency.id && row.isWinner)
          .map((winner) => ({
            election,
            constituency,
            constituencyId: constituency.id,
            winner,
          })),
      ),
  );

const electionRepository = (data: InMemoryData) =>
  Layer.succeed(
    ElectionRepository,
    ElectionRepository.of({
      listElections: Effect.sync(() =>
        data.elections.filter((e) => e.house === "assembly").sort((a, b) => b.year - a.year),
      ),
      latestGeneralElection: Effect.sync(
        () =>
          [...data.elections]
            .filter((e) => e.house === "assembly" && e.kind === "general")
            .sort((a, b) => b.year - a.year)[0] ?? null,
      ),
      findElection: (id) => Effect.sync(() => data.elections.find((e) => e.id === id) ?? null),
      listConstituencies: (electionId) =>
        Effect.sync(() => data.constituencies.filter((c) => c.electionId === electionId)),
      findConstituency: (id) =>
        Effect.sync(() => data.constituencies.find((c) => c.id === id) ?? null),
      findConstituencies: (ids) =>
        Effect.sync(() => data.constituencies.filter((c) => ids.includes(c.id))),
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
      listAssemblySeats: (number, fromYear) =>
        Effect.sync(() =>
          data.elections
            .filter((e) => e.house === "assembly" && e.year >= fromYear)
            .flatMap((election) =>
              data.constituencies
                .filter((c) => c.electionId === election.id && c.number === number)
                .map((c) => ({ electionId: election.id, constituencyId: c.id })),
            ),
        ),
      listElectionCandidacies: (electionId) =>
        Effect.sync(() => data.candidacies.filter((c) => c.electionId === electionId)),
      listSeatTallies: (electionIds) =>
        Effect.sync(() =>
          data.constituencies
            .filter((c) => electionIds.includes(c.electionId))
            .map((c) => {
              const votes = data.candidacies
                .filter((row) => row.constituencyId === c.id)
                .map((row) => row.totalVotes);
              return {
                electionId: c.electionId,
                constituencyId: c.id,
                number: c.number,
                candidates: votes.length,
                electors: data.electors?.get(c.id) ?? null,
                notaVotes: c.notaVotes,
                candidateVotes: votes.reduce((sum, count) => sum + count, 0),
                topVotes: votes.sort((a, b) => b - a).slice(0, 2),
              };
            }),
        ),
      listElectionPartyTallies: (electionIds, seatNumbers) =>
        Effect.sync(() => {
          const keyOf = (row: CandidacyRow) => `${row.electionId} ${row.party?.id}`;
          const counted = new Set(
            data.constituencies
              .filter(({ number }) => seatNumbers === undefined || seatNumbers.includes(number))
              .map(({ id }) => id),
          );
          const stored = data.candidacies.filter(
            (row) => electionIds.includes(row.electionId) && counted.has(row.constituencyId),
          );
          return [...new Set(stored.map(keyOf))].flatMap((key) => {
            const rows = stored.filter((row) => keyOf(row) === key);
            const [first] = rows;
            if (first === undefined) return [];
            const women = rows.filter((row) => row.sex === "F");
            return [
              {
                electionId: first.electionId,
                party: first.party,
                candidates: rows.length,
                women: women.length,
                seatsContested: new Set(rows.map((row) => row.constituencyId)).size,
                seatsWon: rows.filter((row) => row.isWinner).length,
                seatsWonByWomen: women.filter((row) => row.isWinner).length,
                votes: rows.reduce((sum, row) => sum + row.totalVotes, 0),
              },
            ];
          });
        }),
      listWinners: (electionIds) =>
        Effect.sync(() =>
          data.candidacies
            .filter((row) => electionIds.includes(row.electionId) && row.isWinner)
            .map((winner) => ({ constituencyId: winner.constituencyId, winner })),
        ),
      listElectionDocuments: (electionIds) =>
        Effect.sync(() =>
          electionIds.flatMap((electionId) =>
            data.constituencies
              .filter((c) => c.electionId === electionId)
              .slice(0, 1)
              .map(({ source }) => ({ electionId, source })),
          ),
        ),
      partySeatTotals: (house) =>
        Effect.sync(() => {
          const general = new Set(
            data.elections
              .filter(
                (e) =>
                  e.house === house &&
                  e.kind === "general" &&
                  e.year >= firstElectionOn2008Boundaries[house],
              )
              .map((e) => e.id),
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
      listPartyTallies: Effect.sync(() =>
        groupBy(
          data.candidacies.filter((row) => row.party !== null),
          (row) => `${row.party?.id} ${row.electionId}`,
        ).flatMap((rows) => {
          const { party, electionId } = rows[0];
          return party === null
            ? []
            : [
                {
                  party: identified(party),
                  electionId,
                  seatsContested: new Set(rows.map((row) => row.constituencyId)).size,
                  seatsWon: rows.filter((row) => row.isWinner).length,
                  symbols: [...new Set(rows.map((row) => row.symbol))],
                },
              ];
        }),
      ),
      findParty: (id) =>
        Effect.sync(() => {
          const party = data.candidacies.find((row) => row.party?.id === id)?.party ?? null;
          return party === null ? null : identified(party);
        }),
      listGeneralElectionVotes: Effect.sync(() =>
        data.elections
          .filter((e) => e.kind === "general")
          .sort((a, b) => a.year - b.year)
          .flatMap((election) => {
            const seats = data.constituencies.filter((c) => c.electionId === election.id);
            const [first] = seats;
            return first === undefined
              ? []
              : [
                  {
                    election,
                    seats: seats.length,
                    candidateVotes: votesIn(data, (row) => row.electionId === election.id),
                    notaVotes: seats.reduce((sum, seat) => sum + (seat.notaVotes ?? 0), 0),
                    source: first.source,
                  },
                ];
          }),
      ),
      listPartyCandidacies: (partyId, electionId) =>
        Effect.sync(() =>
          data.candidacies.flatMap((row) => {
            const election = data.elections.find((e) => e.id === row.electionId);
            const constituency = data.constituencies.find((c) => c.id === row.constituencyId);
            return row.party?.id === partyId &&
              (electionId === undefined || row.electionId === electionId) &&
              election !== undefined &&
              constituency !== undefined
              ? [
                  {
                    ...row,
                    election,
                    constituency,
                    candidateVotes: votesIn(
                      data,
                      (other) => other.constituencyId === constituency.id,
                    ),
                  },
                ]
              : [];
          }),
        ),
      listCandidacies: (constituencyId) =>
        Effect.sync(() => data.candidacies.filter((c) => c.constituencyId === constituencyId)),
      searchCandidates: (words, limit) =>
        Effect.sync(() => {
          const rows = data.candidacies.flatMap((row) => {
            const election = data.elections.find((e) => e.id === row.electionId);
            const constituency = data.constituencies.find((c) => c.id === row.constituencyId);
            const name = row.candidateNameEn?.toLowerCase() ?? "";
            return election !== undefined &&
              constituency !== undefined &&
              words.every((word) => name.includes(word))
              ? [{ ...row, election, constituency }]
              : [];
          });
          return { total: rows.length, rows: rows.slice(0, limit) };
        }),
      findCandidate: (id) =>
        Effect.sync(() => {
          const row = data.candidacies.find((c) => c.candidateId === id);
          return row === undefined
            ? null
            : { id: row.candidateId, nameEn: row.candidateNameEn, nameTa: row.candidateNameTa };
        }),
      listCandidaciesForCandidate: (candidateId) =>
        Effect.sync(() => data.candidacies.filter((c) => c.candidateId === candidateId)),
      listVacancies: Effect.sync(() => data.vacancies ?? []),
      lokSabhaElection: Effect.sync(
        () => data.elections.find((e) => e.house === "lok_sabha") ?? null,
      ),
      listLokSabhaElections: Effect.sync(() =>
        data.elections
          .filter((e) => e.house === "lok_sabha" && e.kind === "general")
          .sort((a, b) => b.year - a.year),
      ),
      listLokSabhaWinners: (number, fromYear, toYear) =>
        Effect.sync(() =>
          data.elections
            .filter((e) => e.house === "lok_sabha" && e.year >= fromYear && e.year <= toYear)
            .sort((a, b) => b.year - a.year || b.id.localeCompare(a.id))
            .flatMap((election) =>
              data.constituencies
                .filter((c) => c.electionId === election.id && c.number === number)
                .flatMap((c) =>
                  data.candidacies
                    .filter((row) => row.constituencyId === c.id && row.isWinner)
                    .map((winner) => ({ election, constituencyId: c.id, winner })),
                ),
            ),
        ),
      listByeElections: (house) =>
        Effect.sync(() => seatWinners(data, (e) => e.house === house && e.kind === "bye")),
      listDistrictSeats: Effect.sync(() => data.districtSeats ?? []),
      listAssemblyWinners: (seatNumbers, fromYear) =>
        Effect.sync(() =>
          seatWinners(data, (e) => e.house === "assembly" && e.year >= fromYear).filter(
            ({ constituency }) => seatNumbers.includes(constituency.number),
          ),
        ),
      listParliamentMembers: Effect.sync(() => data.members ?? []),
      listLokSabhaSeatsOf: (acNumbers) =>
        Effect.sync(() =>
          [...(data.segments ?? [])].flatMap(([seatId, rows]) =>
            data.constituencies
              .filter((c) => c.id === seatId)
              .flatMap((constituency) =>
                rows
                  .filter((row) => acNumbers.includes(row.acNumber))
                  .map(({ acNumber }) => ({ acNumber, constituency })),
              ),
          ),
        ),
      listSegments: (constituencyId) => Effect.sync(() => data.segments?.get(constituencyId) ?? []),
      listDeclaredTotals: (constituencyId) =>
        Effect.sync(
          () =>
            new Map(
              [...(data.affidavits ?? [])].filter(([id]) =>
                data.candidacies.some(
                  (c) => c.candidacyId === id && c.constituencyId === constituencyId,
                ),
              ),
            ),
        ),
      findAffidavit: (candidacyId) => Effect.sync(() => data.affidavits?.get(candidacyId) ?? null),
    }),
  );
