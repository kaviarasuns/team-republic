import { ingestFail } from "../ingest/errors.ts";
import {
  ASSEMBLY_SEATS_ON_THE_LOK_SABHA_SHEET,
  WORKBOOK_BYE_ELECTIONS,
  type WorkbookByeElection,
} from "./bye-elections.ts";
import { countAt, type SheetRow, textAt } from "./spreadsheet.ts";

export interface ByeCandidateLine {
  readonly name: string;
  readonly party: string | null;
  readonly votes: number;
  readonly row: number;
}

export interface ByeWorkbookResult {
  readonly election: WorkbookByeElection;
  readonly seatName: string;
  readonly row: number;
  readonly candidates: readonly ByeCandidateLine[];
}

const COLUMN = { state: 0, year: 2, seat: 3, winner: 4, others: 7 } as const;
const PARTY_VOTES_NAME = ["Party", "Votes", "Name"];
const TAMIL_NADU = /^(?:T\.N|TAMIL ?NADU)$/i;
const FIRST_YEAR = 1967;

const text = ({ cells }: SheetRow, column: number): string =>
  String(cells[column] ?? "")
    .replace(/\s+/g, " ")
    .trim();

const checkHeadings = (rows: readonly SheetRow[]) => {
  const at = rows.findIndex((row) => text(row, COLUMN.year) === "Year");
  const headings = rows[at];
  const expected = [...PARTY_VOTES_NAME, ...PARTY_VOTES_NAME];
  if (
    headings === undefined ||
    expected.some((heading, index) => text(headings, COLUMN.winner + index) !== heading) ||
    text(rows[at - 1] ?? headings, COLUMN.winner) !== "Winner"
  ) {
    ingestFail("bye-election workbook: the column headings have changed");
  }
};

const candidateAt = (row: SheetRow, column: number): ByeCandidateLine => ({
  party: textAt(row, column, "party"),
  votes: countAt(row, column + 1, "votes"),
  name: textAt(row, column + 2, "name"),
  row: row.row,
});

const tamilNaduPolls = (rows: readonly SheetRow[]) => {
  const polls: { first: SheetRow; more: SheetRow[] }[] = [];
  let isTamilNadu = false;
  for (const row of rows) {
    const state = text(row, COLUMN.state);
    if (state !== "") isTamilNadu = TAMIL_NADU.test(state);
    if (!isTamilNadu) continue;
    if (text(row, COLUMN.seat) !== "") polls.push({ first: row, more: [] });
    else if (text(row, COLUMN.others) !== "") polls.at(-1)?.more.push(row);
  }
  return polls;
};

export const readByeWorkbook = (
  rows: readonly SheetRow[],
  elections: readonly WorkbookByeElection[] = WORKBOOK_BYE_ELECTIONS,
): readonly ByeWorkbookResult[] => {
  checkHeadings(rows);
  const polls = tamilNaduPolls(rows).filter(
    ({ first }) => !ASSEMBLY_SEATS_ON_THE_LOK_SABHA_SHEET.includes(text(first, COLUMN.seat)),
  );
  const unlisted = polls.filter(
    ({ first }) =>
      countAt(first, COLUMN.year, "year") < FIRST_YEAR ||
      !elections.some((entry) => entry.printedSeat === text(first, COLUMN.seat)),
  );
  if (unlisted.length > 0 || polls.length !== elections.length) {
    ingestFail(
      `bye-election workbook: ${polls.length} Tamil Nadu polls, ${elections.length} are listed; not listed: ${unlisted.map(({ first }) => `row ${first.row}`).join(", ")}`,
    );
  }

  return elections.map((election) => {
    const where = `bye-election ${election.id}`;
    const poll = polls.find(({ first }) => text(first, COLUMN.seat) === election.printedSeat);
    if (poll === undefined) return ingestFail(`${where}: not in the workbook`);
    const { first, more } = poll;
    if (countAt(first, COLUMN.year, "year") !== election.printedYear) {
      ingestFail(`${where}: row ${first.row} prints another year than ${election.printedYear}`);
    }
    const winner = candidateAt(first, COLUMN.winner);
    if (election.winnerName !== undefined && election.winnerName.printed !== winner.name) {
      ingestFail(
        `${where}: the winner is printed "${winner.name}", not "${election.winnerName.printed}"`,
      );
    }
    const others = [first, ...more].map((row) => candidateAt(row, COLUMN.others));
    const missing = election.independents?.find(
      (name) => !others.some((candidate) => candidate.name === name),
    );
    if (missing !== undefined) ingestFail(`${where}: no candidate is printed "${missing}"`);
    const candidates = [
      { ...winner, name: election.winnerName?.name ?? winner.name },
      ...others.map((candidate) => ({
        ...candidate,
        party:
          candidate.party === "IND" || election.independents?.includes(candidate.name)
            ? null
            : candidate.party,
      })),
    ];
    candidates.forEach((candidate, index) => {
      const above = candidates[index - 1];
      if (above !== undefined && above.votes < candidate.votes) {
        ingestFail(`${where}: row ${candidate.row} has more votes than the candidate above`);
      }
      if (
        candidate.party !== null &&
        candidates.findIndex((other) => other.party === candidate.party) !== index
      ) {
        ingestFail(`${where}: two candidates of ${candidate.party}`);
      }
    });
    return {
      election,
      seatName: election.printedSeat.replace(/^\d+-/, ""),
      row: first.row,
      candidates,
    };
  });
};
