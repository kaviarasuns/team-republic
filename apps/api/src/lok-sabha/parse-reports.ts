import { isReservation, type Reservation } from "../ingest/constituency-name.ts";
import { ingestFail } from "../ingest/errors.ts";
import type { ParsedParty } from "../ingest/parse-parties.ts";
import { bodyRows, countAt, type SheetRow, textAt } from "./spreadsheet.ts";

const NOTA = "NOTA";

export interface ResultLine {
  readonly sheet: string;
  readonly row: number;
  readonly seat: string;
  readonly name: string;
  readonly party: string;
  readonly symbol: string | null;
  readonly sex: string | null;
  readonly age: number | null;
  readonly category: string | null;
  readonly polled: number;
  readonly valid: number;
  readonly general: number;
  readonly postal: number;
  readonly total: number;
  readonly electors: number;
}

export interface WinnerLine {
  readonly row: number;
  readonly number: number;
  readonly seat: string;
  readonly reservation: Reservation;
  readonly valid: number;
  readonly winner: string;
  readonly party: string;
  readonly votes: number;
  readonly runnerUpVotes: number;
  readonly margin: number;
}

export interface SegmentLine {
  readonly sheet: string;
  readonly row: number;
  readonly seatNumber: number;
  readonly seat: string;
  readonly seatElectors: number;
  readonly acNumber: number;
  readonly acName: string;
  readonly electors: number;
  readonly nota: number;
  readonly candidate: string;
  readonly party: string;
  readonly votes: number;
}

const RESULT_HEADER = [
  "State Name",
  "PC Name",
  "Candidate Name",
  "Gender",
  "Age",
  "Category",
  "Party Name",
  "Party Symbol",
  "Total Votes Polled In The Constituency",
  "Valid Votes",
  "General",
  "Postal",
  "Total",
];
const RESULT_ELECTORS = 16;

const WINNER_HEADER = [
  "SL. NO.",
  "State",
  "Const No.",
  "Constituency",
  "Constituency Type",
  "Total Valid Votes",
  "Winner Name",
  "Social Category",
  "Gender",
  "Party",
  "Party Symbol",
  "Vote Secured",
  "Runner Up Name",
  "Social Category",
  "Gender",
  "Party",
  "Party Symbol",
  "Vote Secured",
  "Margin",
];

const SEGMENT_HEADER = [
  "State/UT Name",
  "PC NO",
  "PC NAME",
  "TOTAL ELECTORS IN PC",
  "AC NO",
  "AC NAME",
  "TOTAL ELECTORS IN AC",
  "TOTAL VALID VOTES IN STATE",
  "NOTA VOTES EVM IN AC",
  "CANDIDATE NAME",
  "PARTY",
  "VOTES SECURED EVM",
];

const PARTY_HEADER = ["Sr. No.", "PARTY TYPE", "ABBREVIATION", "PARTY SYMBOL", "PARTY NAME"];
const PARTY_SUMMARY = "Summary Statement";
const PARTY_SUMMARY_HEADER = ["Sl. No.", "Party Type", "No of Parties Participated"];
const NOT_PARTIES = new Set(["IND", NOTA]);

const inState = (rows: readonly SheetRow[], column: number, state: string) =>
  rows.filter(({ cells }) => String(cells[column] ?? "").trim() === state);

export const parseResultLines = (
  rows: readonly SheetRow[],
  state: string,
): readonly ResultLine[] => {
  const body = bodyRows(rows, RESULT_HEADER, "Detailed Result");
  return inState(body, 0, state).map((line) => {
    const party = textAt(line, 6, "party");
    const isNota = party === NOTA;
    return {
      sheet: line.sheet,
      row: line.row,
      seat: textAt(line, 1, "constituency"),
      name: textAt(line, 2, "candidate"),
      party,
      symbol: isNota ? null : textAt(line, 7, "symbol"),
      sex: isNota ? null : textAt(line, 3, "sex"),
      age: isNota ? null : countAt(line, 4, "age"),
      category: isNota ? null : textAt(line, 5, "category"),
      polled: countAt(line, 8, "votes polled"),
      valid: countAt(line, 9, "valid votes"),
      general: countAt(line, 10, "general votes"),
      postal: countAt(line, 11, "postal votes"),
      total: countAt(line, 12, "total votes"),
      electors: countAt(line, RESULT_ELECTORS, "electors"),
    };
  });
};

export const isNotaLine = (line: ResultLine) => line.party === NOTA;

export const parseWinnerLines = (
  rows: readonly SheetRow[],
  state: string,
): readonly WinnerLine[] => {
  const body = bodyRows(rows, WINNER_HEADER, "Successful Candidates");
  return inState(body, 1, state).map((line) => {
    const reservation = textAt(line, 4, "constituency type");
    if (!isReservation(reservation)) {
      ingestFail(`row ${line.row}: constituency type ${JSON.stringify(reservation)} is unknown`);
    }
    return {
      row: line.row,
      number: countAt(line, 2, "constituency number"),
      seat: textAt(line, 3, "constituency"),
      reservation,
      valid: countAt(line, 5, "valid votes"),
      winner: textAt(line, 6, "winner"),
      party: textAt(line, 9, "party"),
      votes: countAt(line, 11, "winner's votes"),
      runnerUpVotes: countAt(line, 17, "runner-up's votes"),
      margin: countAt(line, 18, "margin"),
    };
  });
};

export const parseSegmentLines = (
  rows: readonly SheetRow[],
  state: string,
): readonly SegmentLine[] => {
  const body = bodyRows(rows, SEGMENT_HEADER, "Assembly Segments");
  return inState(body, 0, state).map((line) => ({
    sheet: line.sheet,
    row: line.row,
    seatNumber: countAt(line, 1, "PC number"),
    seat: textAt(line, 2, "PC name"),
    seatElectors: countAt(line, 3, "electors in PC"),
    acNumber: countAt(line, 4, "AC number"),
    acName: textAt(line, 5, "AC name"),
    electors: countAt(line, 6, "electors in AC"),
    nota: countAt(line, 8, "NOTA votes"),
    candidate: textAt(line, 9, "candidate"),
    party: textAt(line, 10, "party"),
    votes: countAt(line, 11, "votes"),
  }));
};

export const parsePartyLines = (rows: readonly SheetRow[]): readonly ParsedParty[] => {
  const body = bodyRows(rows, PARTY_HEADER, "Political Parties");
  const end = body.findIndex(({ cells }) => cells[0] === PARTY_SUMMARY);
  if (end === -1) ingestFail(`Political Parties: no ${PARTY_SUMMARY}`);
  const listed = body
    .slice(0, end)
    .filter(({ cells }) => cells.some((cell) => cell !== null))
    .map((line) => ({
      abbreviation: textAt(line, 2, "party abbreviation"),
      name: textAt(line, 4, "party name"),
      sourceSheet: line.sheet,
      sourceRow: line.row,
    }));
  const printed = bodyRows(body.slice(end), PARTY_SUMMARY_HEADER, PARTY_SUMMARY)
    .filter(({ cells }) => typeof cells[0] === "number")
    .reduce((total, line) => total + countAt(line, 2, "number of parties"), 0);
  const parties = listed.filter(({ abbreviation }) => !NOT_PARTIES.has(abbreviation));
  if (parties.length !== printed) {
    ingestFail(`Political Parties: ${parties.length} listed, the summary counts ${printed}`);
  }
  return parties;
};
