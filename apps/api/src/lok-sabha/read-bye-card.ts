import { isReservation, type Reservation } from "../ingest/constituency-name.ts";
import { STATE_NAME } from "../ingest/elections.ts";
import { ingestFail } from "../ingest/errors.ts";
import type { CardByeElection } from "./bye-elections.ts";
import { countAt, type SheetRow, textAt } from "./spreadsheet.ts";

export interface ByeCard {
  readonly sheet: string;
  readonly row: number;
  readonly seatName: string;
  readonly reservation: Reservation;
  readonly electors: number;
  readonly nota: number;
  readonly candidates: readonly {
    readonly name: string;
    readonly sex: string;
    readonly age: number;
    readonly category: string;
    readonly partyName: string | null;
    readonly symbol: string;
    readonly byAssemblySeat: readonly number[];
    readonly general: number;
    readonly postal: number;
    readonly total: number;
    readonly row: number;
  }[];
  readonly assemblySeats: readonly {
    readonly number: number;
    readonly name: string;
    readonly electors: number;
  }[];
}

const SEAT = /^No\. and Name of Parliamentary Constituancy (\d+) \((\w+)\) (\S.*)$/;
const ASSEMBLY_SEAT = /^(\d+) : (\S.*)$/;
const VOTES = 7;
const FIGURE = 5;

const text = (row: SheetRow | undefined, column: number): string =>
  String(row?.cells[column] ?? "")
    .replace(/\s+/g, " ")
    .trim();

const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);

export const readByeCard = (rows: readonly SheetRow[], expected: CardByeElection): ByeCard => {
  const where = `bye-election ${expected.id}`;
  const firstCell = (what: string, test: (value: string) => boolean): SheetRow => {
    const [found, ...others] = rows.filter((row) => test(text(row, 0)));
    if (found === undefined || others.length > 0) {
      ingestFail(`${where}: expected one row with ${what}, found ${found ? others.length + 1 : 0}`);
    }
    return found;
  };
  const labelled = (label: string): SheetRow => {
    const [found, ...others] = rows.filter((row) => text(row, 1).startsWith(label));
    if (found === undefined || others.length > 0) {
      ingestFail(`${where}: "${label}" is printed ${found ? others.length + 1 : 0} times`);
    }
    return found;
  };
  const figure = (label: string) => countAt(labelled(label), FIGURE, label);

  firstCell("the year", (value) => value === `BYE Election,${expected.year}`);
  firstCell("the state", (value) =>
    value.startsWith(`Parliamentary Constituency of ${STATE_NAME},`),
  );
  const seatRow = firstCell("the constituency", (value) => SEAT.test(value));
  const [, number, reservation = "", seatName = ""] = SEAT.exec(text(seatRow, 0)) ?? [];
  if (Number(number) !== expected.seatNumber || !isReservation(reservation)) {
    ingestFail(`${where}: the card is for "${text(seatRow, 0)}"`);
  }
  if (!text(labelled("Date(s) Of Poll"), FIGURE).endsWith(`-${expected.year}`)) {
    ingestFail(`${where}: the poll was not in ${expected.year}`);
  }
  if (text(labelled("Whether this is Bye election"), FIGURE) !== "Yes") {
    ingestFail(`${where}: the card is not of a bye-election`);
  }

  const heading = rows.indexOf(firstCell("the candidate table", (value) => value === "SL. No."));
  const headings = rows[heading + 1];
  const assemblySeats: { number: number; name: string }[] = [];
  for (let column = VOTES; ASSEMBLY_SEAT.test(text(headings, column)); column++) {
    const [, seat, name = ""] = ASSEMBLY_SEAT.exec(text(headings, column)) ?? [];
    assemblySeats.push({ number: Number(seat), name });
  }
  if (assemblySeats.length === 0) ingestFail(`${where}: no Assembly seats in the candidate table`);
  const postalColumn = VOTES + assemblySeats.length;

  const votesOf = (row: SheetRow) => {
    const byAssemblySeat = assemblySeats.map((seat, index) =>
      countAt(row, VOTES + index, `votes in ${seat.name}`),
    );
    const postal = countAt(row, postalColumn, "postal votes");
    const total = countAt(row, postalColumn + 1, "total votes");
    const general = sum(byAssemblySeat);
    if (general + postal !== total) ingestFail(`${where}: row ${row.row} does not add up`);
    return { byAssemblySeat, general, postal, total };
  };

  const end = rows.findIndex((row, index) => index > heading && text(row, 0) === "Total");
  if (end === -1) ingestFail(`${where}: the candidate table has no total row`);
  const candidates = rows.slice(heading + 2, end).map((row, index) => {
    if (countAt(row, 0, "serial number") !== index + 1) {
      ingestFail(`${where}: row ${row.row} has serial ${text(row, 0)}`);
    }
    const partyName = textAt(row, 5, "party");
    return {
      name: textAt(row, 1, "name"),
      sex: textAt(row, 2, "sex"),
      age: countAt(row, 3, "age"),
      category: textAt(row, 4, "category"),
      partyName: partyName === "Independent" ? null : partyName,
      symbol: textAt(row, 6, "symbol"),
      ...votesOf(row),
      row: row.row,
    };
  });
  const printed = votesOf(rows[end]!);
  const adds =
    printed.postal === sum(candidates.map((row) => row.postal)) &&
    printed.byAssemblySeat.every(
      (votes, index) => votes === sum(candidates.map((row) => row.byAssemblySeat[index] ?? 0)),
    );
  if (!adds) ingestFail(`${where}: the candidates do not add up to the total row`);
  if (
    printed.general !== figure("Total valid votes counted from EVM") ||
    printed.postal !== figure("Total valid postal votes") ||
    printed.total !== figure("Total valid votes [") ||
    candidates.length !== countAt(labelled("Contested"), FIGURE, "contested")
  ) {
    ingestFail(`${where}: the candidate table does not match the card's own figures`);
  }

  const nota = figure("Total votes polled for 'NOTA'");
  if (
    nota !==
    figure("Votes polled for 'NOTA' on EVM") + figure("Postal votes polled for 'NOTA'")
  ) {
    ingestFail(`${where}: the NOTA votes do not add up`);
  }

  const electorsHeading = rows.indexOf(firstCell("the electors table", (v) => v === "AC"));
  const electorsColumn = rows[electorsHeading]!.cells.findLastIndex((cell) => cell === "Total");
  const withElectors = assemblySeats.map((seat, index) => {
    const row = rows[electorsHeading + 1 + index];
    if (row === undefined || row.cells[0] !== seat.number || text(row, 1) !== seat.name) {
      return ingestFail(`${where}: the electors table does not list ${seat.number} ${seat.name}`);
    }
    return { ...seat, electors: countAt(row, electorsColumn, "electors") };
  });
  const electors = sum(withElectors.map((seat) => seat.electors));
  const [electorsTotal] = rows.filter(
    (row) => text(row, 1) === "Total" && countAt(row, 0, "item") === 4,
  );
  if (electorsTotal === undefined || countAt(electorsTotal, FIGURE, "electors") !== electors) {
    ingestFail(`${where}: the electors do not add up to ${electors}`);
  }

  return {
    sheet: seatRow.sheet,
    row: seatRow.row,
    seatName,
    reservation,
    electors,
    nota,
    candidates,
    assemblySeats: withElectors,
  };
};
