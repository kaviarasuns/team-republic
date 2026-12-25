import type { PartySeatResult } from "@team-republic/contracts";
import { FIRST_ELECTION_ON_2008_BOUNDARIES } from "../ingest/elections.ts";
import type { CandidacyRow, ConstituencyRow, ElectionRow, PartyRow } from "./repository.ts";
import { constituencyTotal, shareChange, voteShare } from "./result-math.ts";

export interface ElectionResults {
  readonly constituencies: ReadonlyArray<ConstituencyRow>;
  readonly candidacies: ReadonlyArray<CandidacyRow>;
}

export interface SeatChange {
  readonly constituency: ConstituencyRow;
  readonly current: PartySeatResult;
  readonly previous: PartySeatResult;
  readonly change: number | null;
}

export interface PartyChange {
  readonly party: PartyRow;
  readonly parties: ReadonlyArray<PartyRow>;
  readonly seats: ReadonlyArray<SeatChange>;
}

interface Seat {
  readonly constituency: ConstituencyRow;
  readonly rows: ReadonlyArray<CandidacyRow>;
}

export const previousGeneralElection = (
  elections: ReadonlyArray<ElectionRow>,
  election: ElectionRow,
): ElectionRow | null =>
  election.house !== "assembly" || election.kind !== "general"
    ? null
    : (elections
        .filter(
          (row) =>
            row.house === "assembly" &&
            row.kind === "general" &&
            row.year >= FIRST_ELECTION_ON_2008_BOUNDARIES &&
            row.year < election.year,
        )
        .sort((a, b) => b.year - a.year)[0] ?? null);

const seatsByNumber = (results: ElectionResults): ReadonlyMap<number, Seat> => {
  const rows = new Map<string, CandidacyRow[]>();
  for (const row of results.candidacies) {
    const list = rows.get(row.constituencyId) ?? [];
    list.push(row);
    rows.set(row.constituencyId, list);
  }
  return new Map(
    results.constituencies.map((constituency) => [
      constituency.number,
      { constituency, rows: rows.get(constituency.id) ?? [] },
    ]),
  );
};

const partyResult = (seat: Seat | undefined, partyId: string): PartySeatResult => {
  if (seat === undefined) return { status: "no_result" };
  const total = constituencyTotal(seat.rows, seat.constituency.notaVotes);
  if (total === 0) return { status: "no_result" };
  const row = seat.rows.find((candidacy) => candidacy.party?.id === partyId);
  return row === undefined
    ? { status: "not_contested" }
    : {
        status: "contested",
        votes: row.totalVotes,
        voteShare: voteShare(row.totalVotes, total),
      };
};

interface PartyStanding {
  readonly party: PartyRow;
  readonly seatsWon: number;
  readonly votes: number;
  readonly isComparable: boolean;
}

const partyStandings = (
  current: ReadonlyMap<number, Seat>,
  previous: ReadonlyMap<number, Seat>,
): ReadonlyArray<PartyStanding> => {
  const standings = new Map<string, PartyStanding>();
  for (const [number, seat] of current) {
    const contestedBefore = new Set(previous.get(number)?.rows.map((row) => row.party?.id));
    for (const row of seat.rows) {
      if (row.party === null) continue;
      const found = standings.get(row.party.id);
      standings.set(row.party.id, {
        party: found?.party ?? row.party,
        seatsWon: (found?.seatsWon ?? 0) + (row.isWinner ? 1 : 0),
        votes: (found?.votes ?? 0) + row.totalVotes,
        isComparable: (found?.isComparable ?? false) || contestedBefore.has(row.party.id),
      });
    }
  }
  return [...standings.values()]
    .filter((standing) => standing.isComparable || standing.seatsWon > 0)
    .sort(
      (a, b) =>
        b.seatsWon - a.seatsWon || b.votes - a.votes || a.party.id.localeCompare(b.party.id),
    );
};

export const partyChange = (
  currentResults: ElectionResults,
  previousResults: ElectionResults,
  partyId: string | undefined,
): PartyChange | null => {
  const current = seatsByNumber(currentResults);
  const previous = seatsByNumber(previousResults);
  const standings = partyStandings(current, previous);
  const chosen =
    standings.find((standing) => standing.party.id === partyId) ??
    standings.find((standing) => standing.isComparable) ??
    standings[0];
  if (chosen === undefined) return null;
  const { party } = chosen;
  return {
    party,
    parties: standings.map((standing) => standing.party),
    seats: [...new Map([...previous, ...current])]
      .sort(([a], [b]) => a - b)
      .map(([number, { constituency }]) => {
        const now = partyResult(current.get(number), party.id);
        const before = partyResult(previous.get(number), party.id);
        return {
          constituency,
          current: now,
          previous: before,
          change:
            now.status === "contested" && before.status === "contested"
              ? shareChange(now.voteShare, before.voteShare)
              : null,
        };
      }),
  };
};
