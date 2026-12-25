import { describe, expect, it } from "@effect/vitest";
import type { PdfPage } from "../../src/ingest/pdf-text.ts";
import type { OldLokSabhaElection } from "../../src/lok-sabha/election.ts";
import { OLD_LOK_SABHA_ELECTIONS } from "../../src/lok-sabha/election.ts";
import { read2009Reports } from "../../src/lok-sabha/read-2009.ts";
import { read2014To2019Reports } from "../../src/lok-sabha/read-2014-2019.ts";
import { addIndexCard, readIndexCard } from "../../src/lok-sabha/read-index-card.ts";
import type { Cell, SheetRow } from "../../src/lok-sabha/spreadsheet.ts";

const STATE = "Tamil Nadu";

type At = readonly [x: number, text: string];

const pdf = (...pages: readonly (readonly (readonly At[])[])[]): readonly PdfPage[] =>
  pages.map((lines, index) => ({
    page: index + 1,
    lines: lines.map((cells, row) => ({
      y: 800 - row * 12,
      cells: cells.map(([x, text]) => ({ x, right: x + text.length * 5, text })),
    })),
  }));

const sheet = (...rows: readonly (readonly Cell[])[]): readonly SheetRow[] =>
  rows.map((cells, index) => ({ sheet: "Sheet", row: index + 1, cells }));

const result2009 = (serial: string, name: string, party: string, votes: readonly string[]) =>
  [
    [37, serial],
    [53, name],
    [185, "M"],
    [215, "40"],
    [239, "GEN"],
    [275, party],
    [345, votes[0] ?? ""],
    [396, votes[1] ?? ""],
    [435, votes[2] ?? ""],
    [497, votes[3] ?? ""],
    [551, "1.00"],
  ] as const;

const segment2009 = (serial: string, name: string, party: string, votes: string) =>
  [
    [77, serial],
    [89, name],
    [311, party],
    [433, votes],
  ] as const;

const pages2009 = (acTotal = "80") => ({
  parties: pdf([
    [[139, "2. LIST OF POLITICAL PARTIES PARTICIPATED"]],
    [
      [82, "1 ."],
      [131, "AAA"],
      [224, "Party A"],
    ],
    [[224, "of Tests"]],
  ]),
  winners: pdf([
    [[101, STATE]],
    [
      [107, "1"],
      [137, "Sample"],
      [254, "Asha"],
      [413, "AAA"],
    ],
    [[254, "Rani"]],
    [[291, "12"]],
    [[143, "PARTY WISE SUMMARY"]],
  ]),
  results: pdf(
    [
      [[17, STATE]],
      [
        [19, "CONSTITUENCY :"],
        [110, "1"],
        [119, "."],
        [125, "Sample"],
        [233, "( Total Electors"],
        [334, "1000"],
        [371, ")"],
      ],
      result2009("1", "ASHA", "CPI(ML)", ["50", "5", "55", "5.50"]),
      [
        [53, "RANI"],
        [275, "(L)"],
      ],
    ],
    [
      [[31, "GENERAL ELECTIONS - INDIA, 2009"]],
      result2009("2", "BALU", "IND", ["30", "0", "30", "3.00"]),
      [
        [185, "TOTAL:"],
        [339, "80"],
        [385, "5"],
        [429, "85"],
        [493, "8.50"],
        [547, "10.00"],
      ],
      [[17, "Tripura"]],
    ],
  ),
  segments: pdf([
    [
      [29, "State-UT Code & Name :"],
      [184, "S22"],
      [204, "-"],
      [209, STATE],
    ],
    [
      [29, "PC No. & Name :"],
      [185, "1"],
      [192, "-"],
      [203, "Sample (SC)"],
    ],
    [
      [29, "AC Number and AC Name :"],
      [187, "7 - Sample East"],
    ],
    segment2009("1", "ASHA", "CPI(ML)", "50"),
    [
      [89, "RANI"],
      [311, "(L)"],
    ],
    segment2009("2", "BALU", "IND", "30"),
    [
      [29, "Total Valid Votes for the AC :"],
      [433, acTotal],
    ],
    [[29, "Valid Postal Ballots for each candidate in the PC"]],
    segment2009("1", "ASHA", "CPI(ML)", "5"),
  ]),
});

describe("read2009Reports", () => {
  it("joins wrapped names and parties, and cites the page and line", () => {
    const reports = read2009Reports(pages2009(), STATE);
    expect(reports.seats).toEqual([
      expect.objectContaining({ number: 1, reservation: "SC", electors: 1000, page: 1, row: 2 }),
    ]);
    expect(reports.results).toMatchObject([
      { name: "ASHA RANI", party: "CPI(ML)(L)", total: 55, page: 1, row: 3 },
      { name: "BALU", party: "IND", total: 30, page: 2, row: 2 },
    ]);
    expect(reports.winners).toMatchObject([{ seat: "Sample", winner: "Asha Rani", party: "AAA" }]);
    expect(reports.parties).toMatchObject([{ abbreviation: "AAA", name: "Party A of Tests" }]);
  });

  it("reads segment votes without the postal list, electors or NOTA", () => {
    const { segments } = read2009Reports(pages2009(), STATE);
    expect(segments).toMatchObject([
      { acNumber: 7, candidate: "ASHA RANI", party: "CPI(ML)(L)", votes: 50, electors: null },
      { acNumber: 7, candidate: "BALU", votes: 30, nota: null },
    ]);
  });

  it("stops when an Assembly total does not match its rows", () => {
    expect(() => read2009Reports(pages2009("81"), STATE)).toThrow(/votes in AC 7/);
  });

  it("stops when an Assembly constituency has no total", () => {
    const pages = pages2009();
    const segments = pages.segments.map((page) => ({
      ...page,
      lines: page.lines.filter((line) => !line.cells[0]?.text.startsWith("Total Valid")),
    }));
    expect(() => read2009Reports({ ...pages, segments }, STATE)).toThrow(/AC 7 has no total/);
  });
});

const election: OldLokSabhaElection = {
  id: "test",
  year: 2019,
  lokSabha: 17,
  layout: "2014-2019",
  landingUrl: "https://example.test",
  nameEn: "Test",
  files: (OLD_LOK_SABHA_ELECTIONS[0] as OldLokSabhaElection).files,
  listedParties: [{ printed: "BBX", name: "Party B", abbreviation: "BBB" }],
  winnerParties: [],
  segmentParties: [{ seat: "Sample", candidate: "BALU", printed: "BBX", party: "BBB" }],
};

const rows2019 = () => {
  const result = (name: string, party: string, general: number, postal: number): Cell[] => {
    const person = party === "NOTA" ? [null, null, null] : ["MALE", 40, "GENERAL"];
    const total = general + postal;
    return [STATE, "Sample ", name, ...person, party, "Kite", general, postal, total, 1, 1, 1000];
  };
  const segment = (name: string, party: string, votes: number): Cell[] => [
    STATE,
    3,
    "Sample ",
    9,
    "Sample West",
    1000,
    5,
    2,
    name,
    party,
    votes,
  ];
  return {
    parties: sheet(
      ["Sr.No.", "PARTY TYPE", "ABBREVIATION", "PARTY SYMBOL", "PARTY NAME"],
      [1, "S", "AAA", "Kite", "Party A"],
      [2, "S", "BBX", "Bat", "Party B"],
      [3, "U", "BBX", "Pot", "Party B of Elsewhere"],
      [4, "Z", "IND", "Pot", "Independent"],
    ),
    winners: sheet(
      ["SL. No.", "STATE", "CONSTITUENCY", "WINNER NAME", "CATEGORY", "SOCIAL CATEGORY"].concat(
        "PARTY",
        "PARTY SYMBOL",
        "MARGIN",
      ),
      [1, STATE, "Sample", "Asha", "GEN", "GEN", "Party A", "Kite", 20],
    ),
    results: sheet(
      [
        " State Name ",
        " PC NAME ",
        " CANDIDATES NAME ",
        " SEX ",
        " AGE ",
        " CATEGORY ",
        " PARTY NAME ",
        " PARTY SYMBOL ",
        " GENERAL ",
        " POSTAL ",
        " TOTAL ",
        "OVER TOTAL ELECTORS IN CONSTITUENCY",
        "OVER TOTAL VOTES POLLED IN CONSTITUENCY",
        "Total Electors",
      ],
      result("ASHA", "AAA", 60, 0),
      result("BALU", "BBB", 40, 0),
      result("NOTA", "NOTA", 2, 0),
    ),
    segments: sheet(
      [
        "State-UT Code & Name",
        "PC NO",
        "PC NAME",
        "AC NO",
        "AC NAME",
        "TOTAL ELECTORS",
        "TOTAL VOTES IN STATE",
        "NOTA VOTES EVM",
        "CANDIDATE NAME",
        "PARTY",
        "VOTES SECURED EVM",
      ],
      segment("ASHA", "AAA", 60),
      segment("BALU", "BBX", 40),
    ),
  };
};

describe("read2014To2019Reports", () => {
  it("numbers the seats from the segments and applies the listed misprints", () => {
    const reports = read2014To2019Reports(rows2019(), election, STATE);
    expect(reports.seats).toMatchObject([{ number: 3, name: "Sample", reservation: "GEN" }]);
    expect(reports.winners).toMatchObject([{ party: "AAA", margin: 20 }]);
    expect(reports.segments.map((line) => line.party)).toEqual(["AAA", "BBB"]);
    expect(reports.parties.map((party) => party.abbreviation)).toEqual(["AAA", "BBB", "BBX"]);
  });

  it.each([
    ["party", { ...election, listedParties: [{ printed: "Q", name: "Q", abbreviation: "R" }] }],
    [
      "segment",
      {
        ...election,
        segmentParties: [
          ...election.segmentParties,
          { seat: "Sample", candidate: "ASHA", printed: "IND", party: "AAA" },
        ],
      },
    ],
    ["winner", { ...election, winnerParties: [{ seat: "Sample", printed: "Z", party: "AAA" }] }],
  ])("stops when a listed %s misprint is not in the file", (_, changed) => {
    expect(() => read2014To2019Reports(rows2019(), changed, STATE)).toThrow(/misprint/);
  });
});

const cardPages = (secondVotes = "4") => {
  const candidate = (
    serial: string,
    name: string,
    party: string,
    votes: readonly string[],
  ): readonly At[] => [
    [49, serial],
    [62, name],
    [140, "Male"],
    [181, "40"],
    [200, "GENERAL"],
    [238, party],
    [272, "KITE"],
    ...votes.map((text, index): At => [310 + index * 40, text]),
  ];
  return pdf([
    [[40, `State: ${STATE}`]],
    [
      [40, "Number & Name of Parliamentary Constituency: 8 : Sampleur"],
      [400, "Type of Constituency: GEN"],
    ],
    [
      [46, "4."],
      [64, "Contested"],
      [491, "2"],
    ],
    [
      [64, "Votes polled for 'NOTA' on EVM"],
      [491, "3"],
    ],
    [
      [64, "Total valid votes counted from EVM [1-6]"],
      [491, "34"],
    ],
    [
      [64, "Postal votes polled for 'NOTA'"],
      [491, "1"],
    ],
    [
      [64, "Total votes polled [IV(1) + V(1+2)]"],
      [491, "40"],
    ],
    [
      [64, "Total valid votes [IV(7) + V(6)]"],
      [491, "35"],
    ],
    [
      [64, "Total votes polled for 'NOTA' [IV(5) + V(4)]"],
      [491, "4"],
    ],
    [
      [65, "(in Block letters)"],
      [309, "43 :"],
      [350, "44 :"],
    ],
    [],
    [],
    candidate("1.", "ASHA", "Party of", ["10", "15", "1", "26"]),
    [
      [62, "RANI"],
      [238, "Nowhere"],
    ],
    [],
    [],
    candidate("2.", "BALU", "Independent", ["5", secondVotes, "0", "9"]),
    [],
    [],
    [
      [47, "43"],
      [61, "East"],
      [125, "1 1 0 50 0 0 0 0 0 0 0 0 1 1 0 50"],
    ],
    [
      [47, "44"],
      [61, "West"],
      [125, "1 1 0 60 0 0 0 0 0 0 0 0 1 1 0 60"],
    ],
  ]);
};

describe("readIndexCard", () => {
  it("adds the seat that voted later, with a party the main list does not have", () => {
    const card = readIndexCard(cardPages(), STATE);
    expect(card.seat).toMatchObject({ number: 8, name: "Sampleur", electors: 110 });
    const reports = addIndexCard(read2014To2019Reports(rows2019(), election, STATE), card);
    expect(reports.seatsWithoutWinnerLine).toEqual([8]);
    expect(reports.unlistedParties.map((party) => party.name)).toEqual(["Party of Nowhere"]);
    expect(reports.results.slice(-3)).toMatchObject([
      { name: "ASHA RANI", party: "Party of Nowhere", general: 25, postal: 1, total: 26 },
      { name: "BALU", party: "IND", total: 9 },
      { party: "NOTA", general: 3, postal: 1, total: 4 },
    ]);
    expect(reports.segments.slice(-4).map((line) => [line.acNumber, line.votes])).toEqual([
      [43, 10],
      [43, 5],
      [44, 15],
      [44, 4],
    ]);
  });

  it("stops when the candidates' votes do not add up to the card's total", () => {
    expect(() => readIndexCard(cardPages("5"), STATE)).toThrow(/do not add up/);
  });
});
