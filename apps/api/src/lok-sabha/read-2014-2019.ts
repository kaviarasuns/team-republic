import { isReservation } from "../ingest/constituency-name.ts";
import { ingestFail } from "../ingest/errors.ts";
import type { ParsedParty } from "../ingest/parse-parties.ts";
import type { OldLokSabhaElection } from "./election.ts";
import { inState } from "./read-2024.ts";
import {
  INDEPENDENT,
  isNotaLine,
  type LokSabhaReports,
  nameKey,
  NOTA,
  type ResultLine,
  type SegmentLine,
} from "./report-lines.ts";
import { bodyRows, countAt, type SheetRow, textAt } from "./spreadsheet.ts";

const PARTY_HEADER = ["PARTY TYPE", "ABBREVIATION", "PARTY SYMBOL", "PARTY NAME"];
const RESULT_HEADER = [
  "State Name",
  "PC NAME",
  "CANDIDATES NAME",
  "SEX",
  "AGE",
  "CATEGORY",
  "PARTY NAME",
  "PARTY SYMBOL",
  "GENERAL",
  "POSTAL",
  "TOTAL",
  "OVER TOTAL ELECTORS IN CONSTITUENCY",
  "OVER TOTAL VOTES POLLED IN CONSTITUENCY",
  "Total Electors",
];
const WINNER_COLUMNS = ["CATEGORY", "SOCIAL CATEGORY", "PARTY", "PARTY SYMBOL", "MARGIN"];
const SEGMENT_CANDIDATE_COLUMNS = ["NOTA VOTES EVM", "CANDIDATE NAME", "PARTY"];
const NOT_PARTIES = new Set([INDEPENDENT, NOTA]);
const ELECTORS = 13;

const withBlanks = (count: number, columns: readonly string[]): readonly (string | null)[] => [
  ...Array.from({ length: count }, () => null),
  ...columns,
];

const readParties = (
  rows: readonly SheetRow[],
  listedParties: OldLokSabhaElection["listedParties"],
): readonly ParsedParty[] => {
  const used = new Set<string>();
  const parties = bodyRows(rows, withBlanks(1, PARTY_HEADER), "Political Parties")
    .filter(({ cells }) => typeof cells[0] === "number")
    .map((line) => {
      const printed = textAt(line, 2, "party abbreviation");
      const name = textAt(line, 4, "party name");
      const rewrite = listedParties.find(
        (entry) => entry.printed === printed && entry.name === name,
      );
      if (rewrite !== undefined) used.add(rewrite.abbreviation);
      return {
        abbreviation: rewrite?.abbreviation ?? printed,
        name,
        sourceSheet: line.sheet,
        sourceRow: line.row,
      };
    })
    .filter(({ abbreviation }) => !NOT_PARTIES.has(abbreviation));
  if (used.size !== listedParties.length) {
    ingestFail("Political Parties: a listed misprint is not in the file");
  }
  return parties;
};

export const read2014To2019Reports = (
  rows: {
    readonly results: readonly SheetRow[];
    readonly winners: readonly SheetRow[];
    readonly segments: readonly SheetRow[];
    readonly parties: readonly SheetRow[];
  },
  { listedParties, winnerParties, segmentParties }: OldLokSabhaElection,
  state: string,
): LokSabhaReports => {
  const parties = readParties(rows.parties, listedParties);
  const abbreviationOf = (printed: string): string => {
    if (printed === INDEPENDENT) return printed;
    const named = parties.filter(
      (party) => party.abbreviation === printed || nameKey(party.name ?? "") === nameKey(printed),
    );
    const [party] = named;
    if (party === undefined || named.length !== 1) {
      ingestFail(`Successful Candidates: party ${printed} is ${named.length} times in the list`);
    }
    return party.abbreviation;
  };

  const electors = new Map<string, number>();
  const results: readonly ResultLine[] = inState(
    bodyRows(rows.results, RESULT_HEADER, "Detailed Result"),
    0,
    state,
  ).map((line) => {
    const party = textAt(line, 6, "party");
    const isNota = party === NOTA;
    const seat = textAt(line, 1, "constituency");
    const printed = countAt(line, ELECTORS, "electors");
    if ((electors.get(seat) ?? printed) !== printed) {
      ingestFail(`row ${line.row}: ${seat} has two different numbers of electors`);
    }
    electors.set(seat, printed);
    return {
      sheet: line.sheet,
      row: line.row,
      page: null,
      seat,
      name: textAt(line, 2, "candidate"),
      party,
      symbol: isNota ? null : textAt(line, 7, "symbol"),
      sex: isNota ? null : textAt(line, 3, "sex"),
      age: isNota ? null : countAt(line, 4, "age"),
      category: isNota ? null : textAt(line, 5, "category"),
      general: countAt(line, 8, "general votes"),
      postal: countAt(line, 9, "postal votes"),
      total: countAt(line, 10, "total votes"),
    };
  });

  const winnerRows = inState(
    bodyRows(rows.winners, withBlanks(4, WINNER_COLUMNS), "Successful Candidates"),
    1,
    state,
  );
  const reservations = new Map(
    winnerRows.map((line) => [nameKey(textAt(line, 2, "constituency")), textAt(line, 4, "type")]),
  );

  const winnerMisprints = new Set<number>();
  const winnerParty = (seat: string, printed: string): string => {
    const misprint = winnerParties.findIndex(
      (entry) => entry.seat === seat && entry.printed === printed,
    );
    if (misprint === -1) return abbreviationOf(printed);
    winnerMisprints.add(misprint);
    return winnerParties[misprint]?.party ?? printed;
  };
  const winners = winnerRows.map((line) => ({
    seat: textAt(line, 2, "constituency"),
    winner: textAt(line, 3, "winner"),
    party: winnerParty(textAt(line, 2, "constituency"), textAt(line, 6, "party")),
    votes: null,
    runnerUpVotes: null,
    margin: countAt(line, 8, "margin"),
  }));
  if (winnerMisprints.size !== winnerParties.length) {
    ingestFail("Successful Candidates: a listed misprint is not in the file");
  }

  const misprints = new Set<number>();
  const seatNumbers = new Map<string, number>();
  const segments: readonly SegmentLine[] = inState(
    bodyRows(rows.segments, withBlanks(7, SEGMENT_CANDIDATE_COLUMNS), "Assembly Segments"),
    0,
    state,
  ).map((line) => {
    const seat = textAt(line, 2, "PC name");
    const seatNumber = countAt(line, 1, "PC number");
    if ((seatNumbers.get(nameKey(seat)) ?? seatNumber) !== seatNumber) {
      ingestFail(`row ${line.row}: ${seat} has two numbers`);
    }
    seatNumbers.set(nameKey(seat), seatNumber);
    const candidate = textAt(line, 8, "candidate");
    const printed = textAt(line, 9, "party");
    const misprint = segmentParties.findIndex(
      (entry) => entry.seat === seat && entry.candidate === candidate && entry.printed === printed,
    );
    if (misprint !== -1) misprints.add(misprint);
    return {
      sheet: line.sheet,
      row: line.row,
      page: null,
      seatNumber,
      acNumber: countAt(line, 3, "AC number"),
      acName: textAt(line, 4, "AC name"),
      electors: countAt(line, 5, "electors in AC"),
      nota: countAt(line, 7, "NOTA votes"),
      candidate,
      party: segmentParties[misprint]?.party ?? printed,
      votes: countAt(line, 10, "votes"),
    };
  });
  if (misprints.size !== segmentParties.length) {
    ingestFail("Assembly Segments: a listed misprint is not in the file");
  }

  return {
    results,
    segments,
    parties,
    unlistedParties: [],
    seatsWithoutWinnerLine: [],
    winners,
    seats: results.filter(isNotaLine).map((nota) => {
      const number = seatNumbers.get(nameKey(nota.seat));
      const reservation = reservations.get(nameKey(nota.seat)) ?? "";
      if (number === undefined || !isReservation(reservation)) {
        ingestFail(`${nota.seat}: no number or constituency type`);
      }
      return {
        sheet: nota.sheet,
        row: nota.row,
        page: null,
        number,
        name: nota.seat,
        reservation,
        electors: electors.get(nota.seat) ?? 0,
        validVotes: null,
        polledVotes: null,
      };
    }),
  };
};
