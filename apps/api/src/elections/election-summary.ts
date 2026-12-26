import type { ElectionRow, PartyRow, ElectionPartyTallyRow, SeatTallyRow } from "./repository.ts";
import { constituencyTotal, margin, shareChange, voteShare } from "./result-math.ts";

const SEATS_LISTED = 5;

const sum = <T>(rows: ReadonlyArray<T>, value: (row: T) => number): number =>
  rows.reduce((total, row) => total + value(row), 0);

export const seatTotal = (seat: SeatTallyRow): number =>
  constituencyTotal([{ totalVotes: seat.candidateVotes }], seat.notaVotes);

const tallyName = ({ party }: ElectionPartyTallyRow): string =>
  party?.abbreviation ?? party?.nameEn ?? "";

const mostSeatsFirst = (a: ElectionPartyTallyRow, b: ElectionPartyTallyRow): number =>
  b.seatsWon - a.seatsWon || b.votes - a.votes || tallyName(a).localeCompare(tallyName(b));

interface CountedSeat {
  readonly constituencyId: string;
  readonly electors: number;
  readonly votes: number;
}

const seatsWithElectors = (seats: ReadonlyArray<SeatTallyRow>): ReadonlyArray<CountedSeat> =>
  seats.flatMap((seat) =>
    seat.electors === null
      ? []
      : [
          {
            constituencyId: seat.constituencyId,
            electors: seat.electors,
            votes: seatTotal(seat),
          },
        ],
  );

export const turnout = (seats: ReadonlyArray<SeatTallyRow>) => {
  const counted = seatsWithElectors(seats);
  if (counted.length === 0) return null;
  const electors = sum(counted, (seat) => seat.electors);
  const votes = sum(counted, (seat) => seat.votes);
  return { electors, votes, percent: voteShare(votes, electors), seats: counted.length };
};

export const seatsWon = (tallies: ReadonlyArray<ElectionPartyTallyRow>) =>
  tallies
    .filter((tally) => tally.seatsWon > 0)
    .sort(mostSeatsFirst)
    .map(({ party, seatsWon: seats }) => ({ party, seats }));

export const nearestElections = (
  elections: ReadonlyArray<ElectionRow>,
  election: ElectionRow,
): { readonly previous: ElectionRow | null; readonly next: ElectionRow | null } => {
  const general = elections
    .filter((row) => row.house === election.house && row.kind === "general")
    .sort((a, b) => a.year - b.year);
  return {
    previous: general.findLast((row) => row.year < election.year) ?? null,
    next: general.find((row) => row.year > election.year) ?? null,
  };
};

export const womenAmong = (tallies: ReadonlyArray<ElectionPartyTallyRow>) => {
  const stood = sum(tallies, (tally) => tally.women);
  return stood === 0 ? null : { stood, won: sum(tallies, (tally) => tally.seatsWonByWomen) };
};

const votesOf = (seats: ReadonlyArray<SeatTallyRow>) => {
  const counted = seats.flatMap(({ notaVotes }) => (notaVotes === null ? [] : [notaVotes]));
  return {
    nota: counted.length === 0 ? null : sum(counted, (votes) => votes),
    total: sum(seats, seatTotal),
  };
};

const partyId = (party: PartyRow | null): string | null => party?.id ?? null;

const lowestFirst = <T>(seats: ReadonlyArray<T>, value: (seat: T) => number): ReadonlyArray<T> =>
  seats.toSorted((a, b) => value(a) - value(b)).slice(0, SEATS_LISTED);

const highestFirst = <T>(seats: ReadonlyArray<T>, value: (seat: T) => number): ReadonlyArray<T> =>
  lowestFirst(seats, (seat) => -value(seat));

export interface ElectionTallies {
  readonly seats: ReadonlyArray<SeatTallyRow>;
  readonly parties: ReadonlyArray<ElectionPartyTallyRow>;
}

export const talliesOf = (electionId: string, tallies: ElectionTallies): ElectionTallies => ({
  seats: tallies.seats.filter((row) => row.electionId === electionId),
  parties: tallies.parties.filter((row) => row.electionId === electionId),
});

export const summarise = (current: ElectionTallies, previous: ElectionTallies | null) => {
  const votes = votesOf(current.seats);
  const before = previous === null ? null : votesOf(previous.seats);
  const wins = current.seats.flatMap((seat) => {
    const lead = margin(seat.topVotes.map((totalVotes) => ({ totalVotes })));
    const total = seatTotal(seat);
    return lead === null || total === 0
      ? []
      : [{ constituencyId: seat.constituencyId, margin: lead, total }];
  });
  const withShare = ({ total, ...win }: (typeof wins)[number]) => ({
    ...win,
    marginShare: voteShare(win.margin, total),
  });
  const polled = seatsWithElectors(current.seats);
  const turnoutOf = (seat: CountedSeat) => seat.votes / seat.electors;
  const withPercent = (seat: CountedSeat) => ({
    ...seat,
    percent: voteShare(seat.votes, seat.electors),
  });
  return {
    candidates: sum(current.parties, (tally) => tally.candidates),
    women: womenAmong(current.parties),
    nota:
      votes.nota === null
        ? null
        : { votes: votes.nota, voteShare: voteShare(votes.nota, votes.total) },
    isFirstWithNota: votes.nota !== null && before !== null && before.nota === null,
    totalVotes: votes.total,
    parties: current.parties.toSorted(mostSeatsFirst).map((tally) => {
      const share = voteShare(tally.votes, votes.total);
      const earlier = previous?.parties.find((row) => partyId(row.party) === partyId(tally.party));
      return {
        party: tally.party,
        candidates: tally.candidates,
        seatsContested: tally.seatsContested,
        seatsWon: tally.seatsWon,
        seatShare: voteShare(tally.seatsWon, current.seats.length),
        votes: tally.votes,
        voteShare: share,
        change:
          before === null || earlier === undefined
            ? null
            : {
                seatsWon: tally.seatsWon - earlier.seatsWon,
                voteShare: shareChange(share, voteShare(earlier.votes, before.total)),
              },
      };
    }),
    closestWins: lowestFirst(wins, (win) => win.margin).map(withShare),
    largestWins: highestFirst(wins, (win) => win.margin / win.total).map(withShare),
    highestTurnout: highestFirst(polled, turnoutOf).map(withPercent),
    lowestTurnout: lowestFirst(polled, turnoutOf).map(withPercent),
  };
};
