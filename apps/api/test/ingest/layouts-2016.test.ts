import { describe, expect, it } from "@effect/vitest";
import { assembleResults, type ResultSources } from "../../src/ingest/assemble.ts";
import { CONSTITUENCY_COUNT } from "../../src/ingest/elections.ts";
import { newWorkbook } from "../../src/ingest/excel.ts";
import { FLAT_HEADER } from "../../src/ingest/parse-detailed-results-flat.ts";
import { parseDetailedResults } from "../../src/ingest/parse-detailed-results.ts";
import { parseParties } from "../../src/ingest/parse-parties.ts";
import type { ParsedWinner } from "../../src/ingest/parse-winners.ts";

// Synthetic fixture. These names and numbers are not election results.

type Line = readonly [name: string, party: string, general: number, postal: number];

const DEFAULT_LINES: readonly Line[] = [
  ["CANDIDATE A", "TPA", 80, 2],
  ["CANDIDATE B", "IND", 30, 1],
  ["None of the Above", "NOTA", 5, 0],
];

/** One flat-layout constituency; `blank` leaves every vote and electors cell empty. */
const rowsFor = (
  number: number,
  name = `Test Ac ${number}`,
  lines: readonly Line[] = DEFAULT_LINES,
  blank = false,
) => {
  const constituencyTotal = lines.reduce((sum, [, , general, postal]) => sum + general + postal, 0);
  return lines.map(([candidate, party, general, postal]) => [
    number,
    name,
    candidate,
    party === "NOTA" ? "" : "M",
    party === "NOTA" ? "" : 40,
    party === "NOTA" ? "" : "GEN",
    party,
    ...(blank
      ? ["", "", "", "", ""]
      : [general, postal, general + postal, 1000, constituencyTotal]),
  ]);
};

const flatWorkbook = (groups: readonly (readonly (readonly unknown[])[])[]) => {
  const workbook = newWorkbook();
  const sheet = workbook.addWorksheet("WorksheetName");
  sheet.addRow(["Detailed Results"]);
  sheet.addRow([...FLAT_HEADER]);
  for (const group of groups) for (const row of group) sheet.addRow([...row]);
  return workbook;
};

describe("parseDetailedResults, 2016 flat layout", () => {
  it("reads candidates, NOTA, the repeated totals and a printed (SC) suffix", () => {
    const parsed = parseDetailedResults(flatWorkbook([rowsFor(1, "Test Ac (SC)"), rowsFor(2)]));
    expect(parsed.grandTotal).toBeNull();
    expect(parsed.adjourned).toEqual([]);
    const [first] = parsed.constituencies;
    expect(first).toMatchObject({
      number: 1,
      name: "Test Ac",
      reservationSuffix: "SC",
      electors: 1000,
      nota: { generalVotes: 5, postalVotes: 0, totalVotes: 5, sourceRow: 5 },
      printedTotal: { generalVotes: null, postalVotes: null, totalVotes: 118, sourceRow: 3 },
    });
    expect(first?.candidates.map((c) => [c.name, c.fileRank, c.partyAbbreviation])).toEqual([
      ["CANDIDATE A", null, "TPA"],
      ["CANDIDATE B", null, "IND"],
    ]);
  });

  it("returns a constituency with every vote cell blank as adjourned", () => {
    const parsed = parseDetailedResults(
      flatWorkbook([rowsFor(1), rowsFor(2, "Test Ac 2", DEFAULT_LINES, true)]),
    );
    expect(parsed.constituencies.map((c) => c.number)).toEqual([1]);
    expect(parsed.adjourned).toEqual([
      { number: 2, name: "Test Ac 2", sourceSheet: "WorksheetName", sourceRow: 6 },
    ]);
  });

  it("rejects a constituency whose Total Votes differs between rows", () => {
    const rows = rowsFor(1).map((row, index) => (index === 1 ? [...row.slice(0, 11), 999] : row));
    expect(() => parseDetailedResults(flatWorkbook([rows]))).toThrow(
      /Total Votes is not the same on every row/,
    );
  });

  it("rejects a constituency without a NOTA row", () => {
    const rows = rowsFor(1, "Test Ac 1", DEFAULT_LINES.slice(0, 2));
    expect(() => parseDetailedResults(flatWorkbook([rows]))).toThrow(/no NOTA row/);
  });

  it("rejects an AC number that comes back after another AC", () => {
    expect(() => parseDetailedResults(flatWorkbook([rowsFor(1), rowsFor(2), rowsFor(1)]))).toThrow(
      /AC number 1 appears twice/,
    );
  });
});

describe("parseParties, 2016 layout", () => {
  const workbook = (rows: readonly (readonly unknown[])[]) => {
    const book = newWorkbook();
    const sheet = book.addWorksheet("WorksheetName");
    sheet.addRow(["List Of Political Parties Participated"]);
    sheet.addRow(["Party Type", "Party Name", "Party Abbreviation"]);
    for (const row of rows) sheet.addRow([...row]);
    return book;
  };

  it("reads type code, name and abbreviation, upper-casing the abbreviation", () => {
    expect(
      parseParties(
        workbook([
          ["N", "Test Party A", "TPA"],
          ["U", "Test Party B", "tpb"],
          ["Z", "Independent", "IND"],
          ["Z1", "None of the Above", "NOTA"],
        ]),
      ).map((party) => [party.abbreviation, party.name, party.sourceRow]),
    ).toEqual([
      ["TPA", "Test Party A", 3],
      ["TPB", "Test Party B", 4],
      ["IND", "Independent", 5],
      ["NOTA", "None of the Above", 6],
    ]);
  });

  it("rejects an unknown party type code and two abbreviations that differ only in case", () => {
    expect(() => parseParties(workbook([["X", "Test Party", "TP"]]))).toThrow(/party type/);
    expect(() =>
      parseParties(
        workbook([
          ["S", "Test Party", "Tp"],
          ["S", "Other Party", "TP"],
        ]),
      ),
    ).toThrow(/duplicate party abbreviation TP/);
  });
});

describe("assembleResults with known gaps and no summary sheet", () => {
  const ADJOURNED = 5;
  const OMITTED = 7;

  const sources = (): ResultSources => {
    const groups = Array.from({ length: CONSTITUENCY_COUNT }, (_, index) =>
      rowsFor(
        index + 1,
        index === 2 ? "Test Ac 3 (SC)" : `Test Ac ${index + 1}`,
        DEFAULT_LINES,
        index + 1 === ADJOURNED,
      ),
    );
    const detailed = parseDetailedResults(flatWorkbook(groups));
    const winners: ParsedWinner[] = detailed.constituencies
      .filter((c) => c.number !== OMITTED)
      .map((c) => ({
        constituencyNumber: c.number,
        constituencyName: c.name.toUpperCase(),
        candidateName: "Candidate a",
        partyAbbreviation: "TPA",
        totalVotes: null,
        runnerUp: null,
        margin: null,
        ignoreCase: true,
        sourceSheet: "WorksheetName",
        sourceRow: c.number,
      }));
    return {
      detailed,
      parties: [{ abbreviation: "TPA", name: "Test Party A", sourceSheet: "S", sourceRow: 3 }],
      winners,
      summaries: null,
    };
  };

  it("stores the polled ACs, takes reservation from the suffix and matches names ignoring case", () => {
    const assembled = assembleResults(sources(), {
      pollAdjourned: [ADJOURNED],
      winnersListOmits: [OMITTED],
    });
    expect(assembled.constituencies).toHaveLength(CONSTITUENCY_COUNT - 1);
    expect(assembled.constituencies.some((c) => c.number === ADJOURNED)).toBe(false);
    expect(assembled.constituencies[2]).toMatchObject({ reservation: "SC", districtEn: null });
    expect(assembled.constituencies[0]).toMatchObject({ reservation: null, notaVotes: 5 });
    expect(assembled.constituencies[0]?.candidates.map((c) => [c.rank, c.partyKey])).toEqual([
      [1, "abbr:TPA"],
      [2, null],
    ]);
  });

  it("rejects an adjourned AC that is not listed, and a listed one that has votes", () => {
    expect(() => assembleResults(sources(), { winnersListOmits: [OMITTED] })).toThrow(
      /ACs listed without votes \(poll adjourned\): found \[5\], expected \[\]/,
    );
    expect(() =>
      assembleResults(sources(), { pollAdjourned: [ADJOURNED, 6], winnersListOmits: [OMITTED] }),
    ).toThrow(/found \[5\], expected \[5, 6\]/);
  });

  it("rejects a winners-list gap that is not configured, and a configured one the file prints", () => {
    expect(() => assembleResults(sources(), { pollAdjourned: [ADJOURNED] })).toThrow(
      /AC 7 Test Ac 7: no row in the successful-candidates file/,
    );
    expect(() =>
      assembleResults(sources(), { pollAdjourned: [ADJOURNED], winnersListOmits: [OMITTED, 8] }),
    ).toThrow(/listed in winnersListOmits, but successful-candidates row 8 prints it/);
  });

  it("rejects candidate votes plus NOTA that differ from the repeated Total Votes", () => {
    const broken = sources();
    const first = broken.detailed.constituencies[0]!;
    const changed: ResultSources = {
      ...broken,
      detailed: {
        ...broken.detailed,
        constituencies: [
          { ...first, printedTotal: { ...first.printedTotal, totalVotes: 117 } },
          ...broken.detailed.constituencies.slice(1),
        ],
      },
    };
    expect(() =>
      assembleResults(changed, { pollAdjourned: [ADJOURNED], winnersListOmits: [OMITTED] }),
    ).toThrow(/total votes: candidate votes plus NOTA are 118, the file prints 117/);
  });
});
