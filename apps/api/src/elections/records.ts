import type { SeatRecordKind } from "@team-republic/contracts";
import { firstElectionOn2008Boundaries } from "../lok-sabha/election.ts";
import { womenAmong } from "./election-summary.ts";
import { groupBy } from "./party-record.ts";
import type {
  ElectionPartyTallyRow,
  ElectionRow,
  PartyRow,
  SeatTallyRow,
  SeatWinnerRow,
} from "./repository.ts";
import { constituencyTotal, voteShare } from "./result-math.ts";

const PLACES_SHOWN = 5;

const AS_MANY_VOTERS_AS_ELECTORS = [{ electionId: "tn-ae-1989", number: 186 }];

interface Seat {
  readonly election: ElectionRow;
  readonly tally: SeatTallyRow;
  readonly winner: SeatWinnerRow["winner"];
}

export type Figures =
  | { readonly type: "lead"; readonly winnerVotes: number; readonly runnerUpVotes: number }
  | { readonly type: "share"; readonly part: number; readonly whole: number }
  | { readonly type: "count" };

interface Measured {
  readonly exact: number;
  readonly value: number;
  readonly figures: Figures;
}

const lead = ({ tally }: Seat): Measured | null => {
  const [winnerVotes, runnerUpVotes] = tally.topVotes;
  if (winnerVotes === undefined || runnerUpVotes === undefined) return null;
  const votes = winnerVotes - runnerUpVotes;
  return { exact: votes, value: votes, figures: { type: "lead", winnerVotes, runnerUpVotes } };
};

const share = (part: number, whole: number): Measured => ({
  exact: part / whole,
  value: voteShare(part, whole),
  figures: { type: "share", part, whole },
});

const countOf = (value: number): Measured => ({ exact: value, value, figures: { type: "count" } });

const votesIn = ({ tally }: Seat): number =>
  constituencyTotal([{ totalVotes: tally.candidateVotes }], tally.notaVotes);

const winningShare = (seat: Seat): Measured | null => {
  const [winnerVotes] = seat.tally.topVotes;
  return winnerVotes === undefined ? null : share(winnerVotes, votesIn(seat));
};

const knownElectors = ({ electionId, number, electors }: SeatTallyRow): number | null =>
  AS_MANY_VOTERS_AS_ELECTORS.some(
    (seat) => seat.electionId === electionId && seat.number === number,
  )
    ? null
    : electors;

const turnout = (seat: Seat): Measured | null => {
  const electors = knownElectors(seat.tally);
  return electors === null ? null : share(votesIn(seat), electors);
};

const nota = (seat: Seat): Measured | null =>
  seat.tally.notaVotes === null ? null : share(seat.tally.notaVotes, votesIn(seat));

const winnerAge = ({ winner }: Seat): Measured | null =>
  winner.age === null ? null : countOf(winner.age);

const SEAT_RECORDS: ReadonlyArray<{
  readonly kind: SeatRecordKind;
  readonly order: "highest" | "lowest";
  readonly measure: (seat: Seat) => Measured | null;
}> = [
  { kind: "closest-win", order: "lowest", measure: lead },
  {
    kind: "most-candidates",
    order: "highest",
    measure: ({ tally }) => countOf(tally.candidates),
  },
  { kind: "largest-margin", order: "highest", measure: lead },
  { kind: "smallest-winning-share", order: "lowest", measure: winningShare },
  { kind: "youngest-winner", order: "lowest", measure: winnerAge },
  { kind: "oldest-winner", order: "highest", measure: winnerAge },
  { kind: "highest-turnout", order: "highest", measure: turnout },
  { kind: "lowest-turnout", order: "lowest", measure: turnout },
  { kind: "highest-nota", order: "highest", measure: nota },
];

const topPlaces = <T>(
  rows: ReadonlyArray<T>,
  value: (row: T) => number,
  order: "highest" | "lowest",
): ReadonlyArray<T & { readonly place: number }> => {
  const direction = order === "lowest" ? 1 : -1;
  const sorted = rows.toSorted((a, b) => direction * (value(a) - value(b)));
  let place = 0;
  return sorted
    .map((row, index) => {
      const before = sorted[index - 1];
      if (before === undefined || value(before) !== value(row)) place = index + 1;
      return { ...row, place };
    })
    .filter((row) => row.place <= PLACES_SHOWN);
};

const seatRecords = (seats: ReadonlyArray<Seat>) =>
  SEAT_RECORDS.flatMap(({ kind, order, measure }) => {
    const measured = seats.flatMap((seat) => {
      const result = measure(seat);
      return result === null ? [] : [{ ...seat, ...result }];
    });
    const [oldest] = measured;
    return oldest === undefined
      ? []
      : [
          {
            kind,
            sinceYear: oldest.election.year,
            seats: topPlaces(measured, (row) => row.exact, order),
          },
        ];
  });

const womenRecords = (
  elections: ReadonlyArray<ElectionRow>,
  seats: ReadonlyArray<Seat>,
  parties: ReadonlyArray<ElectionPartyTallyRow>,
) => {
  const counted = elections.map((election) => ({
    election,
    women: womenAmong(parties.filter((row) => row.electionId === election.id)),
    seats: seats.filter((seat) => seat.election.id === election.id).length,
  }));
  return {
    womenElected: topPlaces(
      counted.flatMap(({ women, ...row }) => (women === null ? [] : [{ ...row, won: women.won }])),
      (row) => row.won,
      "highest",
    ),
    womenNotRecorded: counted
      .filter(({ women }) => women === null)
      .map(({ election }) => election.year),
  };
};

const partiesOf = (results: ReadonlyArray<Seat>) => {
  const parties: Array<{ readonly year: number; readonly party: PartyRow }> = [];
  for (const { election, winner } of results) {
    if (winner.party !== null) parties.push({ year: election.year, party: winner.party });
  }
  return parties;
};

const partyChanges = (elections: ReadonlyArray<ElectionRow>, seats: ReadonlyArray<Seat>) => {
  const compared = elections.filter(
    ({ house, year }) => year >= firstElectionOn2008Boundaries[house],
  );
  const bySeat = groupBy(
    seats.filter(({ election }) => compared.includes(election)),
    ({ tally }) => String(tally.number),
  )
    .toSorted((a, b) => a[0].tally.number - b[0].tally.number)
    .map((results) => {
      const parties = partiesOf(results);
      return {
        constituencyId: (results.at(-1) ?? results[0]).tally.constituencyId,
        hasEveryResult: results.length === compared.length,
        parties,
        distinct: new Set(parties.map(({ party }) => party.id)).size,
      };
    });
  const complete = bySeat.filter((seat) => seat.hasEveryResult);
  return {
    years: compared.map(({ year }) => year),
    seatsCompared: complete.length,
    differentEveryTime: complete.filter((seat) => seat.distinct === compared.length),
    sameEveryTime: complete.filter(
      (seat) => seat.parties.length === compared.length && seat.distinct === 1,
    ),
    leftOut: bySeat.filter((seat) => !seat.hasEveryResult).map((seat) => seat.constituencyId),
  };
};

export const electionRecords = (
  elections: ReadonlyArray<ElectionRow>,
  tallies: {
    readonly seats: ReadonlyArray<SeatTallyRow>;
    readonly parties: ReadonlyArray<ElectionPartyTallyRow>;
  },
  winners: ReadonlyArray<SeatWinnerRow>,
) => {
  const oldestFirst = elections.toSorted((a, b) => a.year - b.year);
  const winnerOf = new Map(winners.map((row) => [row.constituencyId, row.winner]));
  const seats = oldestFirst.flatMap((election) =>
    tallies.seats
      .filter((tally) => tally.electionId === election.id)
      .flatMap((tally): ReadonlyArray<Seat> => {
        const winner = winnerOf.get(tally.constituencyId);
        return winner === undefined ? [] : [{ election, tally, winner }];
      }),
  );
  return {
    seatRecords: seatRecords(seats),
    turnoutLeftOut: seats.filter(({ tally }) => knownElectors(tally) === null),
    ...womenRecords(oldestFirst, seats, tallies.parties),
    partyChanges: partyChanges(oldestFirst, seats),
  };
};
