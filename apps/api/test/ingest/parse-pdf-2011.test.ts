import { describe, expect, it } from "@effect/vitest";
import {
  parseDetailed2011,
  parseParties2011,
  parseReport2011,
  parseWinners2011,
  splitSections,
} from "../../src/ingest/parse-pdf-2011.ts";
import { type PdfPage, toLines } from "../../src/ingest/pdf-text.ts";

// Synthetic fixture. These names and numbers are not election results. The x
// positions copy the 2011 report's columns.

type Cells = readonly (readonly [x: number, text: string])[];

const page = (number: number, rows: readonly Cells[]): PdfPage => ({
  page: number,
  lines: rows.map((cells, index) => ({
    y: 800 - index * 18,
    cells: cells.map(([x, text]) => ({ x, right: x + 10, text })),
  })),
});

const RUNNING: Cells = [
  [
    136,
    "Election Commission of India- State Election, 2011 to the Legislative Assembly Of Tamil Nadu",
  ],
];
const footer = (n: number): Cells => [[273, `Page ${n} of 9`]];

const heading = (number: number, name: string, electors: number): Cells => [
  [18, "Constituency"],
  [126, `${number}.`],
  [138, name],
  [372, "TOTAL ELECTORS :"],
  [513, String(electors)],
];

const candidate = (
  rank: number,
  name: string,
  party: string,
  general: number,
  postal: number,
  percent: string,
): Cells => [
  [49, String(rank)],
  [60, name],
  [208, "M"],
  [236, "40"],
  [273, "GEN"],
  [318, party],
  [402, String(general)],
  [462, String(postal)],
  [501, String(general + postal)],
  [549, percent],
];

const turnout = (general: number, postal: number, percent: string): Cells => [
  [24, "TURNOUT"],
  [234, "TOTAL:"],
  [400, String(general)],
  [457, String(postal)],
  [502, String(general + postal)],
  [556, percent],
];

const DETAILED_HEADER: readonly Cells[] = [
  RUNNING,
  [[203, "DETAILED RESULTS"]],
  [[390, "VALID VOTES POLLED"]],
  [[534, "% VOTES"]],
  [
    [72, "CANDIDATE NAME"],
    [198, "SEX"],
    [233, "AGE"],
    [260, "CATEGORY"],
    [324, "PARTY"],
    [385, "GENERAL"],
    [445, "POSTAL"],
    [492, "TOTAL"],
    [541, "POLLED"],
  ],
];

/** AC 1: 600 + 300 + 100 = 1000 valid votes of 2000 electors. */
const detailedPage = (
  rows: readonly Cells[] = [
    heading(1, "Test Ac (SC)", 2000),
    candidate(1, "CANDIDATE A", "TPA", 590, 10, "60.00"),
    candidate(2, "CANDIDATE B WITH A", "IND", 300, 0, "30.00"),
    [[60, "LONG NAME"]],
    candidate(3, "CANDIDATE C", "TPA", 100, 0, "10.00"),
    turnout(990, 10, "50.00"),
    [
      [234, "GRAND TOTAL:"],
      [400, "990"],
      [457, "10"],
      [502, "1000"],
    ],
  ],
) => page(5, [...DETAILED_HEADER, ...rows, footer(3)]);

type SectionTitle = Parameters<ReturnType<typeof splitSections>["get"]>[0];

const located = (pages: readonly PdfPage[], title: SectionTitle) =>
  splitSections(pages).get(title) ?? [];

describe("toLines", () => {
  it("groups items on one baseline, left to right, and drops blank items", () => {
    const lines = toLines([
      { x: 300, y: 500.4, width: 20, text: "B" },
      { x: 10, y: 500, width: 20, text: "A" },
      { x: 10, y: 480, width: 20, text: "  C  " },
      { x: 50, y: 480, width: 20, text: " " },
    ]);
    expect(lines.map((line) => line.cells.map((cell) => cell.text))).toEqual([["A", "B"], ["C"]]);
  });
});

describe("parseDetailed2011", () => {
  it("reads candidates, joins a wrapped name and cites the page and line", () => {
    const parsed = parseDetailed2011(located([detailedPage()], "DETAILED RESULTS"));
    expect(parsed.grandTotal).toMatchObject({
      generalVotes: 990,
      postalVotes: 10,
      totalVotes: 1000,
    });
    const [ac] = parsed.constituencies;
    expect(ac).toMatchObject({
      number: 1,
      name: "Test Ac",
      reservationSuffix: "SC",
      electors: 2000,
      nota: null,
      heading: { sourcePage: 5, sourceRow: 6 },
      printedTotal: { generalVotes: 990, postalVotes: 10, totalVotes: 1000, sourcePage: 5 },
    });
    expect(
      ac?.candidates.map((c) => [c.fileRank, c.name, c.partyAbbreviation, c.sourceRow]),
    ).toEqual([
      [1, "CANDIDATE A", "TPA", 7],
      [2, "CANDIDATE B WITH A LONG NAME", "IND", 8],
      [3, "CANDIDATE C", "TPA", 10],
    ]);
  });

  it("rejects a printed % that is not total / valid votes", () => {
    const rows = [
      heading(1, "Test Ac", 2000),
      candidate(1, "CANDIDATE A", "TPA", 600, 0, "61.00"),
      candidate(2, "CANDIDATE B", "IND", 400, 0, "40.00"),
      turnout(1000, 0, "50.00"),
    ];
    expect(() => parseDetailed2011(located([detailedPage(rows)], "DETAILED RESULTS"))).toThrow(
      /prints 61.00%/,
    );
  });

  it("rejects a turnout % that is not valid votes / electors", () => {
    const rows = [
      heading(1, "Test Ac", 2000),
      candidate(1, "CANDIDATE A", "TPA", 600, 0, "60.00"),
      candidate(2, "CANDIDATE B", "IND", 400, 0, "40.00"),
      turnout(1000, 0, "51.00"),
    ];
    expect(() => parseDetailed2011(located([detailedPage(rows)], "DETAILED RESULTS"))).toThrow(
      /AC 1 turnout: prints 51.00%/,
    );
  });

  it("rejects ranks out of order and an unrecognised line", () => {
    const outOfOrder = [
      heading(1, "Test Ac", 2000),
      candidate(2, "CANDIDATE A", "TPA", 600, 0, "60.00"),
      candidate(1, "CANDIDATE B", "IND", 400, 0, "40.00"),
      turnout(1000, 0, "50.00"),
    ];
    expect(() =>
      parseDetailed2011(located([detailedPage(outOfOrder)], "DETAILED RESULTS")),
    ).toThrow(/rank 2, expected 1/);
    const stray = [heading(1, "Test Ac", 2000), [[300, "Something else"]] as Cells];
    expect(() => parseDetailed2011(located([detailedPage(stray)], "DETAILED RESULTS"))).toThrow(
      /candidate name is blank/,
    );
  });

  it("rejects a constituency with no TURNOUT line", () => {
    const rows = [
      heading(1, "Test Ac", 2000),
      candidate(1, "CANDIDATE A", "TPA", 600, 0, "60.00"),
      heading(2, "Other Ac", 2000),
    ];
    expect(() => parseDetailed2011(located([detailedPage(rows)], "DETAILED RESULTS"))).toThrow(
      /AC 1 has no TURNOUT line/,
    );
  });
});

const partiesPage = page(1, [
  RUNNING,
  [[138, "LIST OF PARTICIPATING POLITICAL PARTIES"]],
  [
    [54, "PARTY TYPE"],
    [132, "ABBREVIATION"],
    [228, "PARTY"],
  ],
  [[24, "NATIONAL PARTIES"]],
  [
    [83, "1 ."],
    [132, "TPA"],
    [225, "Test Party A"],
  ],
  [[24, "STATE PARTIES - OTHER STATES"]],
  [
    [83, "2 ."],
    [132, "TPB"],
    [225, "Test Party B With A"],
  ],
  [[225, "Long Name"]],
  [[24, "INDEPENDENTS"]],
  [
    [78, "3 ."],
    [132, "IND"],
    [225, "Independent"],
  ],
  footer(1),
]);

const winnersPage = page(2, [
  RUNNING,
  [[191, "LIST OF SUCCESSFUL CANDIDATES"]],
  [
    [120, "CONSTITUENCY"],
    [258, "WINNER"],
    [432, "SEX"],
    [480, "PARTY"],
  ],
  [
    [100, "1"],
    [114, "Test Ac (SC)"],
    [255, "Candidate A"],
    [441, "M"],
    [482, "TPA"],
  ],
  [[140, "PARTY WISE SUMMARY"]],
  [
    [150, "Test Party A"],
    [310, "1"],
  ],
]);

describe("parseParties2011 and parseWinners2011", () => {
  it("reads parties under section labels and joins a wrapped name", () => {
    expect(
      parseParties2011(located([partiesPage], "LIST OF PARTICIPATING POLITICAL PARTIES")).map(
        (party) => [party.abbreviation, party.name, party.sourcePage, party.sourceRow],
      ),
    ).toEqual([
      ["TPA", "Test Party A", 1, 5],
      ["TPB", "Test Party B With A Long Name", 1, 7],
      ["IND", "Independent", 1, 10],
    ]);
  });

  it("reads winners up to the party-wise summary, dropping the reservation suffix", () => {
    expect(parseWinners2011(located([winnersPage], "LIST OF SUCCESSFUL CANDIDATES"))).toEqual([
      expect.objectContaining({
        constituencyNumber: null,
        constituencyName: "Test Ac",
        candidateName: "Candidate A",
        partyAbbreviation: "TPA",
        ignoreCase: true,
      }),
    ]);
  });

  it("rejects a serial number out of sequence", () => {
    const skipped = page(1, [
      [
        [83, "2 ."],
        [132, "TPA"],
        [225, "Test Party A"],
      ],
    ]);
    expect(() =>
      parseParties2011(
        located(
          [{ ...skipped, lines: [...partiesPage.lines.slice(0, 2), ...skipped.lines] }],
          "LIST OF PARTICIPATING POLITICAL PARTIES",
        ),
      ),
    ).toThrow(/serial 2, expected 1/);
  });
});

describe("parseReport2011", () => {
  it("attributes continuation pages to the section before them", () => {
    const continued = page(3, [
      [
        [100, "2"],
        [114, "Other Ac"],
        [255, "Candidate B"],
        [441, "F"],
        [482, "TPB"],
      ],
    ]);
    const report = parseReport2011([
      partiesPage,
      { ...winnersPage, lines: winnersPage.lines.slice(0, 4) },
      continued,
      detailedPage(),
    ]);
    expect(report.winners.map((winner) => winner.constituencyName)).toEqual([
      "Test Ac",
      "Other Ac",
    ]);
    expect(report.detailed.constituencies).toHaveLength(1);
    expect(report.parties).toHaveLength(3);
  });

  it("fails when a section is missing", () => {
    expect(() => parseReport2011([partiesPage, detailedPage()])).toThrow(
      /no LIST OF SUCCESSFUL CANDIDATES section/,
    );
  });
});
