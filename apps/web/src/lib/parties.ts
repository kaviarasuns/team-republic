import { formatPercent, type Locale } from "@team-republic/client";
import {
  isTamil,
  type PartyElectionResult,
  type PartyListing,
  type PartySeat,
} from "@team-republic/contracts";
import { matchesTamil, shortNamesInTamil } from "./tamil-search.ts";

const ASSEMBLY_SEATS = 234;

const EXTREMES = 5;

const AXIS_TOPS = [0.1, 0.2, 0.5, 1, 2, 4, 10, 20, 30, 40, 50, 60, 80, 100];

const collator = new Intl.Collator("en-IN");

const plain = (text: string): string => text.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, "");

const listedAs = ({ party }: PartyListing): string => party.abbreviation ?? party.name.en ?? "";

export const hasWonSeat = ({ tallies }: PartyListing): boolean =>
  tallies.some(({ seatsWon }) => seatsWon > 0);

export const inListOrder = (parties: ReadonlyArray<PartyListing>): ReadonlyArray<PartyListing> =>
  parties.toSorted(
    (a, b) =>
      Number(hasWonSeat(b)) - Number(hasWonSeat(a)) ||
      collator.compare(listedAs(a), listedAs(b)) ||
      collator.compare(a.party.name.en ?? "", b.party.name.en ?? ""),
  );

const findPartiesInTamil = (
  parties: ReadonlyArray<PartyListing>,
  query: string,
): ReadonlyArray<PartyListing> => {
  const isExact = ({ party }: PartyListing) =>
    shortNamesInTamil(party.abbreviation).includes(plain(query));
  return inListOrder(parties)
    .filter(({ party }) =>
      matchesTamil(query, {
        english: [],
        party: { abbreviation: party.abbreviation, name: party.name.en },
      }),
    )
    .toSorted((a, b) => Number(isExact(b)) - Number(isExact(a)));
};

export const findParties = (
  parties: ReadonlyArray<PartyListing>,
  query: string,
): ReadonlyArray<PartyListing> => {
  if (isTamil(query)) return findPartiesInTamil(parties, query);
  const words = query.split(/\s+/).map(plain);
  const abbreviations = ({ party, otherAbbreviations }: PartyListing) =>
    [party.abbreviation ?? "", ...otherAbbreviations].map(plain);
  const isExact = (listing: PartyListing) => abbreviations(listing).includes(plain(query));
  return inListOrder(parties)
    .filter((listing) => {
      const texts = [...abbreviations(listing), plain(listing.party.name.en ?? "")];
      return words.every((word) => texts.some((text) => text.includes(word)));
    })
    .toSorted((a, b) => Number(isExact(b)) - Number(isExact(a)));
};

export const shareText = (votes: number, share: number, locale: Locale): string =>
  share === 0 && votes > 0 ? `< ${formatPercent(0.01, locale)}` : formatPercent(share, locale);

export const axisTop = (elections: ReadonlyArray<PartyElectionResult>): number => {
  const highest = Math.max(0, ...elections.map(({ result }) => result?.voteShare ?? 0));
  return AXIS_TOPS.find((top) => top >= highest) ?? 100;
};

export const highestShare = (elections: ReadonlyArray<PartyElectionResult>) =>
  elections.toSorted((a, b) => (b.result?.voteShare ?? -1) - (a.result?.voteShare ?? -1))[0]
    ?.election;

export const missingSeats = ({ election, seatsInReport }: PartyElectionResult): number =>
  election.house === "assembly" ? ASSEMBLY_SEATS - seatsInReport : 0;

export const newestFirst = (
  elections: ReadonlyArray<PartyElectionResult>,
): ReadonlyArray<PartyElectionResult> =>
  elections.toSorted(
    (a, b) => b.election.year - a.election.year || a.election.house.localeCompare(b.election.house),
  );

export const shareExtremes = (seats: ReadonlyArray<PartySeat>) => {
  const byShare = seats.toSorted((a, b) => b.voteShare - a.voteShare || b.votes - a.votes);
  return byShare.length <= EXTREMES * 2
    ? { all: byShare, highest: [], lowest: [] }
    : {
        all: byShare,
        highest: byShare.slice(0, EXTREMES),
        lowest: byShare.slice(-EXTREMES).toReversed(),
      };
};
