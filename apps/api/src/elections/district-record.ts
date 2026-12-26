import { districtSlug } from "@team-republic/contracts";
import { type ElectionTallies, seatTotal } from "./election-summary.ts";
import { groupBy } from "./party-record.ts";
import type {
  DistrictSeatRow,
  ElectionPartyTallyRow,
  ElectionRow,
  SeatTallyRow,
  SeatWinnerRow,
} from "./repository.ts";
import { margin, voteShare } from "./result-math.ts";

const COMPARED_SHARE_PERCENT = 3;

export const districtsOf = (rows: ReadonlyArray<DistrictSeatRow>) =>
  groupBy(rows, ({ districtEn }) => districtSlug(districtEn)).map((seats) => ({
    slug: districtSlug(seats[0].districtEn),
    nameEn: seats[0].districtEn,
    nameTa: seats[0].districtTa,
    seats,
  }));

export interface DistrictResultRow extends SeatWinnerRow {
  readonly margin: number | null;
  readonly marginShare: number | null;
}

export const withMargins = (
  winners: ReadonlyArray<SeatWinnerRow>,
  tallies: ReadonlyArray<SeatTallyRow>,
): ReadonlyArray<DistrictResultRow> => {
  const tallyOf = new Map(tallies.map((tally) => [tally.constituencyId, tally]));
  return winners.map((row) => {
    const tally = tallyOf.get(row.constituency.id);
    const lead =
      tally === undefined ? null : margin(tally.topVotes.map((totalVotes) => ({ totalVotes })));
    return {
      ...row,
      margin: lead,
      marginShare: tally === undefined || lead === null ? null : voteShare(lead, seatTotal(tally)),
    };
  });
};

export const lastResult = (
  results: ReadonlyArray<DistrictResultRow>,
  term: ElectionRow,
  seatNumber: number,
): DistrictResultRow | null => {
  const own = results.filter(({ constituency }) => constituency.number === seatNumber);
  return (
    own
      .filter(({ election }) => election.termElectionId === term.id)
      .toSorted((a, b) => b.election.id.localeCompare(a.election.id))[0] ??
    own.find(({ election }) => election.id === term.id) ??
    null
  );
};

export const closestResult = (
  results: ReadonlyArray<DistrictResultRow>,
  electionId: string,
): DistrictResultRow | null =>
  results
    .filter(({ election, margin: lead }) => election.id === electionId && lead !== null)
    .toSorted((a, b) => (a.margin ?? 0) - (b.margin ?? 0))[0] ?? null;

const totalVotes = ({ seats }: ElectionTallies): number =>
  seats.reduce((sum, seat) => sum + seatTotal(seat), 0);

export const sharesAgainstState = (district: ElectionTallies, state: ElectionTallies) => {
  const here = new Map(district.parties.map((tally) => [tally.party?.id, tally]));
  const [districtVotes, stateVotes] = [totalVotes(district), totalVotes(state)];
  const shareHere = (tally: ElectionPartyTallyRow | undefined) =>
    tally === undefined ? null : voteShare(tally.votes, districtVotes);
  return state.parties
    .flatMap(({ party, votes }) => {
      const tally = here.get(party?.id);
      return party === null
        ? []
        : [
            {
              party,
              seatsContested: tally?.seatsContested ?? 0,
              seatsWon: tally?.seatsWon ?? 0,
              voteShare: shareHere(tally),
              stateVoteShare: voteShare(votes, stateVotes),
            },
          ];
    })
    .filter(
      (row) =>
        row.seatsWon > 0 ||
        Math.max(row.voteShare ?? 0, row.stateVoteShare) >= COMPARED_SHARE_PERCENT,
    )
    .sort(
      (a, b) => (b.voteShare ?? -1) - (a.voteShare ?? -1) || b.stateVoteShare - a.stateVoteShare,
    );
};
