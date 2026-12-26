import type { House } from "@team-republic/contracts";
import { firstElectionOn2008Boundaries } from "../lok-sabha/election.ts";
import type {
  ConstituencyRow,
  ElectionRow,
  ElectionVotesRow,
  PartyCandidacyRow,
} from "./repository.ts";
import { constituencyTotal, voteShare } from "./result-math.ts";

const HOUSES: ReadonlyArray<House> = ["assembly", "lok_sabha"];

export const groupBy = <A>(
  rows: ReadonlyArray<A>,
  keyOf: (row: A) => string,
): ReadonlyArray<readonly [A, ...A[]]> => {
  const groups = new Map<string, [A, ...A[]]>();
  for (const row of rows) {
    const group = groups.get(keyOf(row));
    if (group === undefined) groups.set(keyOf(row), [row]);
    else group.push(row);
  }
  return [...groups.values()];
};

export interface ElectionTally {
  readonly election: ElectionRow;
  readonly seatsContested: number;
  readonly seatsWon: number;
  readonly symbols: ReadonlyArray<string | null>;
}

export const houseTallies = (tallies: ReadonlyArray<ElectionTally>) =>
  HOUSES.flatMap((house) => {
    const own = tallies.filter(
      ({ election }) => election.kind === "general" && election.house === house,
    );
    if (own.length === 0) return [];
    const years = own.map(({ election }) => election.year);
    return [
      {
        house,
        elections: own.length,
        firstYear: Math.min(...years),
        lastYear: Math.max(...years),
        seatsContested: own.reduce((sum, row) => sum + row.seatsContested, 0),
        seatsWon: own.reduce((sum, row) => sum + row.seatsWon, 0),
      },
    ];
  });

export const latestSymbol = (tallies: ReadonlyArray<ElectionTally>) => {
  const latest = tallies
    .filter(({ election }) => election.kind === "general")
    .toSorted((a, b) => b.election.year - a.election.year)[0];
  const [name, ...others] = latest?.symbols ?? [];
  return latest === undefined || name === undefined || name === null || others.length > 0
    ? null
    : { name, year: latest.election.year };
};

export const tallyElections = (
  candidacies: ReadonlyArray<PartyCandidacyRow>,
): ReadonlyArray<ElectionTally> =>
  groupBy(candidacies, ({ election }) => election.id).map((rows) => ({
    election: rows[0].election,
    seatsContested: new Set(rows.map(({ constituency }) => constituency.id)).size,
    seatsWon: rows.filter((row) => row.isWinner).length,
    symbols: [...new Set(rows.map((row) => row.symbol))],
  }));

const seatTotal = ({ candidateVotes, constituency }: PartyCandidacyRow): number =>
  constituencyTotal([{ totalVotes: candidateVotes }], constituency.notaVotes);

export const seatShare = (row: PartyCandidacyRow): number =>
  voteShare(row.totalVotes, seatTotal(row));

export const electionResults = (
  candidacies: ReadonlyArray<PartyCandidacyRow>,
  elections: ReadonlyArray<ElectionVotesRow>,
) => {
  const tallies = tallyElections(candidacies);
  const spans = houseTallies(tallies);
  return elections
    .filter(({ election }) =>
      spans.some(
        ({ house, firstYear, lastYear }) =>
          house === election.house && election.year >= firstYear && election.year <= lastYear,
      ),
    )
    .map(({ election, source, seats, candidateVotes, notaVotes }) => {
      const tally = tallies.find((row) => row.election.id === election.id);
      const rows = candidacies.filter((row) => row.election.id === election.id);
      const votes = rows.reduce((sum, row) => sum + row.totalVotes, 0);
      const contested = new Map(rows.map((row) => [row.constituency.id, seatTotal(row)]));
      return {
        election,
        source,
        seatsInReport: seats,
        result:
          tally === undefined
            ? null
            : {
                seatsContested: tally.seatsContested,
                seatsWon: tally.seatsWon,
                votes,
                voteShare: voteShare(
                  votes,
                  constituencyTotal([{ totalVotes: candidateVotes }], notaVotes),
                ),
                contestedVoteShare: voteShare(
                  votes,
                  [...contested.values()].reduce((sum, total) => sum + total, 0),
                ),
              },
      };
    });
};

export interface RepeatWin {
  readonly house: House;
  readonly constituency: ConstituencyRow;
  readonly years: ReadonlyArray<number>;
}

export const repeatWins = (
  candidacies: ReadonlyArray<PartyCandidacyRow>,
): ReadonlyArray<RepeatWin> => {
  const wins = candidacies
    .filter(
      ({ election, isWinner }) =>
        isWinner &&
        election.kind === "general" &&
        election.year >= firstElectionOn2008Boundaries[election.house],
    )
    .toSorted((a, b) => b.election.year - a.election.year);
  return groupBy(wins, ({ election, constituency }) => `${election.house} ${constituency.number}`)
    .filter((rows) => rows.length > 1)
    .map((rows) => ({
      house: rows[0].election.house,
      constituency: rows[0].constituency,
      years: rows.map(({ election }) => election.year).toReversed(),
    }))
    .sort(
      (a, b) => b.years.length - a.years.length || a.constituency.number - b.constituency.number,
    );
};
