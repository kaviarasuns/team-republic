import { ingestFail } from "../ingest/errors.ts";
import type { LokSabhaReports } from "./report-lines.ts";
import { countAt, type SheetRow, textAt } from "./spreadsheet.ts";

export const CANDIDATE_SHEET = "cand_wise";
export const ELECTORS_SHEET = "electors";

const letters = (name: string) => name.toUpperCase().replace(/[^A-Z]/g, "");

const byColumn = (rows: readonly SheetRow[], what: string) => {
  const header = rows.find(({ cells }) => cells[0] === "ST_CODE");
  if (header === undefined) ingestFail(`${what}: no header row`);
  const column = (name: string): number => {
    const index = header.cells.indexOf(name);
    if (index === -1) ingestFail(`${what}: no column ${name}`);
    return index;
  };
  return {
    has: (name: string) => header.cells.includes(name),
    text: (row: SheetRow, name: string) => textAt(row, column(name), name),
    count: (row: SheetRow, name: string) => countAt(row, column(name), name),
    ofState: (state: string) =>
      rows.filter(({ row, cells }) => row > header.row && cells[column("ST_NAME")] === state),
  };
};

const sameLines = (what: string, report: readonly string[], sheet: readonly string[]) => {
  const left = [...report].sort();
  const right = [...sheet].sort();
  const length = Math.max(left.length, right.length);
  for (let index = 0; index < length; index++) {
    if (left[index] !== right[index]) {
      ingestFail(
        `${what}: ${left[index] ?? "nothing"} in the report, ${right[index] ?? "nothing"} in the spreadsheet`,
      );
    }
  }
};

export const checkCandidateSheet = (
  { seats, results }: Pick<LokSabhaReports, "seats" | "results">,
  sheets: { readonly candidates: readonly SheetRow[]; readonly electors: readonly SheetRow[] },
  state: string,
) => {
  const electors = byColumn(sheets.electors, "electors sheet");
  sameLines(
    "constituencies",
    seats.map(({ number, name, reservation, electors: count }) => {
      const contested = results.filter((line) => line.seat === name).length;
      return [number, letters(name), reservation, count, contested].join(", ");
    }),
    electors
      .ofState(state)
      .map((row) =>
        [
          electors.count(row, "PC_NO"),
          letters(electors.text(row, "PC_NAME")),
          electors.text(row, "PC_TYPE"),
          electors.count(row, "TOT_ELECTORS"),
          electors.count(row, "TOT_CONTESTANT"),
        ].join(", "),
      ),
  );
  const candidates = byColumn(sheets.candidates, "candidates sheet");
  const hasCategory = candidates.has("CAND_CATEGORY");
  const numbers = new Map(seats.map(({ number, name }) => [name, number]));
  sameLines(
    "candidates",
    results.map(({ seat, name, sex, category, party, total }) =>
      [
        numbers.get(seat),
        letters(name),
        sex,
        hasCategory ? category : null,
        party.replace(/ /g, ""),
        total,
      ].join(", "),
    ),
    candidates
      .ofState(state)
      .map((row) =>
        [
          candidates.count(row, "PC_NO"),
          letters(candidates.text(row, "CAND_NAME")),
          candidates.text(row, "CAND_SEX"),
          hasCategory ? candidates.text(row, "CAND_CATEGORY") : null,
          candidates.text(row, "PARTYABBRE").replace(/ /g, ""),
          candidates.count(row, "TOTVOTPOLL"),
        ].join(", "),
      ),
  );
};
