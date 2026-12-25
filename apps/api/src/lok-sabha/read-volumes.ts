import { splitReservationSuffix } from "../ingest/constituency-name.ts";
import { ingestFail } from "../ingest/errors.ts";
import type { ParsedParty } from "../ingest/parse-parties.ts";
import { type Located, same } from "../ingest/pdf-report.ts";
import type { PdfPage } from "../ingest/pdf-text.ts";
import type { VolumeLokSabhaElection } from "./election.ts";
import { readSeats1967To1999 } from "./read-volumes-1967-1999.ts";
import { readSeats2004 } from "./read-volumes-2004.ts";
import type { LokSabhaReports } from "./report-lines.ts";
import { type Agree, checkAgainstMisprints } from "./seat-misprints.ts";
import {
  checkPartyVotes,
  linesOfState,
  readSeatSummaries,
  readSeatTypes,
  readVolumeParties,
  readVolumeWinners,
  type SeatSummary,
  type VolumeSeat,
} from "./volume-tables.ts";

const letters = (name: string) => name.toUpperCase().replace(/[^A-Z]/g, "");

const cited = (line: Located) => ({ sheet: null, row: line.line, page: line.page });

const checkSummary = (seat: VolumeSeat, summary: SeatSummary, agree: Agree) => {
  const { number, candidates } = seat;
  const printed = splitReservationSuffix(summary.name);
  const own = splitReservationSuffix(seat.name);
  agree(number, "summary name", letters(own.name), letters(printed.name));
  if (printed.reservation !== null) {
    agree(number, "summary reservation", own.reservation ?? "GEN", printed.reservation);
  }
  for (const [label, candidate, placed] of [
    ["winner", candidates[0], summary.winner],
    ["runner-up", candidates[1], summary.runnerUp],
  ] as const) {
    if (candidate === undefined) ingestFail(`PC ${number}: no ${label}`);
    agree(number, `summary ${label}`, letters(candidate.name), letters(placed.name));
    agree(number, `summary ${label} party`, candidate.party, placed.party);
  }
  const contested = summary.figures.get("I CONTESTED");
  if (contested !== undefined) agree(number, "summary contested", candidates.length, contested);
};

const withoutSpaces = (abbreviation: string) => abbreviation.replace(/ /g, "");

const listedAbbreviation = (parties: readonly ParsedParty[], printed: string): string => {
  const listed = parties.filter(
    ({ abbreviation }) => withoutSpaces(abbreviation) === withoutSpaces(printed),
  );
  const [party] = listed;
  if (party === undefined || listed.length !== 1) {
    ingestFail(`party ${printed} is ${listed.length} times in the parties list`);
  }
  return party.abbreviation;
};

export const readVolumes = (
  volumes: { readonly one: readonly PdfPage[]; readonly two: readonly PdfPage[] },
  election: Pick<
    VolumeLokSabhaElection,
    "layout" | "stateName" | "misprints" | "candidatesNumberedOutOfOrder"
  >,
): LokSabhaReports => {
  const { layout, stateName, misprints, candidatesNumberedOutOfOrder } = election;
  const types = readSeatTypes(volumes.one, stateName);
  const lines = linesOfState(volumes.one, "DETAILED RESULTS", stateName, types.states);
  const summaries = readSeatSummaries(volumes.two, stateName);
  const summaryOf = (number: number): SeatSummary => {
    const summary = summaries.get(number);
    if (summary === undefined) ingestFail(`PC ${number}: no summary page`);
    return summary;
  };
  const seats = checkAgainstMisprints(misprints, (agree) => {
    const read =
      layout === "volumes-2004"
        ? readSeats2004(lines, summaryOf, agree)
        : readSeats1967To1999(lines, summaryOf, candidatesNumberedOutOfOrder, agree);
    for (const seat of read) checkSummary(seat, summaryOf(seat.number), agree);
    return read.map((seat) => ({ ...seat, ...splitReservationSuffix(seat.name) }));
  });
  same(seats.length, summaries.size, `${stateName} summary pages`);
  same(seats.length, types.general + types.sc + types.st, `${stateName} constituencies`);
  for (const [reservation, count] of [
    ["SC", types.sc],
    ["ST", types.st],
  ] as const) {
    const reserved = seats.filter((seat) => seat.reservation === reservation);
    same(reserved.length, count, `${stateName} ${reservation} constituencies`);
  }
  checkPartyVotes(
    volumes.one,
    stateName,
    seats.map((seat) => seat.candidates),
  );

  const parties = readVolumeParties(volumes.one);
  return {
    parties,
    unlistedParties: [],
    seatsWithoutWinnerLine: [],
    segments: [],
    seats: seats.map((seat) => ({
      ...cited(seat.heading),
      number: seat.number,
      name: seat.name,
      reservation: seat.reservation ?? "GEN",
      electors: seat.electors,
      validVotes: seat.valid,
      polledVotes: seat.voters,
    })),
    results: seats.flatMap((seat) =>
      seat.candidates.map(({ at, votes, ...candidate }) => ({
        ...cited(at),
        ...candidate,
        party: listedAbbreviation(parties, candidate.party),
        seat: seat.name,
        symbol: null,
        total: votes,
      })),
    ),
    winners: readVolumeWinners(volumes.one, stateName, types.states).map(
      ({ number, seat, winner, party }) => {
        const summary = summaryOf(number);
        return {
          seat: splitReservationSuffix(seat).name,
          winner,
          party: listedAbbreviation(parties, party),
          votes: summary.winner.votes,
          runnerUpVotes: summary.runnerUp.votes,
          margin: summary.margin,
        };
      },
    ),
  };
};
