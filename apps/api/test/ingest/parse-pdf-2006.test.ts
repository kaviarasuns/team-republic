import { describe, expect, it } from "vitest";
import { assembleResults } from "../../src/ingest/assemble.ts";
import type { Report2006Misprints } from "../../src/ingest/elections.ts";
import { parseReport2006 } from "../../src/ingest/parse-pdf-2006.ts";
import type { PdfPage } from "../../src/ingest/pdf-text.ts";

type Cells = readonly (readonly [x: number, text: string])[];

const TITLE: Cells = [
  [
    124,
    "Election Commission of India - State Election, 2006 to the Legislative Assembly of Tamil Nadu",
  ],
];
const SUMMARY_TITLE: Cells = [
  [
    114,
    "Election Commission of India, State Election,2006 to the legislative assembly of Tamil Nadu",
  ],
];
const pageNumber = (value: string): Cells => [[271, value]];

const figures = (
  sex: string,
  age: string,
  category: string,
  party: string,
  general: string,
  postal: string,
  total: string,
  raisedName?: string,
): Cells => [
  ...(raisedName === undefined ? [] : ([[131, raisedName]] as const)),
  [241, sex],
  [268, age],
  [289, category],
  [350, party],
  [409, general],
  [464, postal],
  [500, total],
];

const ranked = (rank: number, name: string): Cells => [
  [74, String(rank)],
  [81, `. ${name}`],
];

const detailedPage = (heading: string, rows: readonly Cells[]): readonly Cells[] => [
  TITLE,
  [[208, "DETAILED RESULTS"]],
  [[208, heading]],
  [[402, "VALID VOTES POLLED"]],
  [[69, "No. CANDIDATE NAME SEX AGE CATEGORY PARTY GENERAL POSTAL TOTAL"]],
  ...rows,
  pageNumber("257"),
];

interface SummaryFigures {
  readonly heading: string | null;
  readonly contested: number;
  readonly voters?: number;
  readonly postal: number;
  readonly rejectedPostal: number;
  readonly valid: number;
  readonly winner: string;
  readonly runnerUp: string;
  readonly margin: number;
}

const summaryPage = (seat: SummaryFigures): readonly Cells[] => {
  const voters = seat.voters ?? seat.valid + seat.rejectedPostal;
  return [
    SUMMARY_TITLE,
    [[174, "CONSTITUENCY DATA - SUMMARY"]],
    ...(seat.heading === null ? [] : [[[26, `CONSTITUENCY ${seat.heading}`]] as const]),
    [[26, "I. CANDIDATES"]],
    [[44, `4. CONTESTED ${seat.contested} 0 ${seat.contested}`]],
    [[26, "II. ELECTORS"]],
    [[44, "1. GENERAL 5000 4990 9990"]],
    [[44, "2. SERVICE 5 5 10"]],
    [[44, "3. TOTAL 5005 4995 10000"]],
    [[26, "III. VOTERS"]],
    [[44, `1. GENERAL 1 1 ${voters - seat.postal}`]],
    [[44, "2. PROXY 0"]],
    [[44, `3. POSTAL ${seat.postal}`]],
    [[44, `4. TOTAL ${voters}`]],
    [[26, `III(A). POLLING PERCENTAGE ${(voters / 100).toFixed(2)}`]],
    [[26, "IV. VOTES"]],
    [[50, `1. REJECTED VOTES (POSTAL) ${seat.rejectedPostal}`]],
    [[50, "2. VOTES NOT RETREIVED FROM EVM 0"]],
    [[50, `3. TOTAL VALID VOTES POLLED ${seat.valid}`]],
    [[26, "VII. RESULT"]],
    [[32, `WINNER ${seat.winner}`]],
    [[32, `RUNNER-UP ${seat.runnerUp}`]],
    [[32, `MARGIN ${seat.margin} ( 10.00% of Total Valid Votes)`]],
  ];
};

const FIRST: SummaryFigures = {
  heading: "1 - Testpur(SC)",
  contested: 3,
  postal: 1100,
  rejectedPostal: 5,
  valid: 7100,
  winner: "ADMK CANDIDATE.A,B 4068",
  runnerUp: "TPB CANDIDATE C LONG NAME 3000",
  margin: 1068,
};

const SECOND: SummaryFigures = {
  heading: "2 - Sample Nagar",
  contested: 2,
  postal: 3,
  rejectedPostal: 0,
  valid: 1003,
  winner: "TPB CANDIDATE K P K 602",
  runnerUp: "ADMK CANDIDATE F 401",
  margin: 201,
};

interface Options {
  readonly first?: Partial<SummaryFigures>;
  readonly second?: Partial<SummaryFigures>;
  readonly extraSummary?: Partial<SummaryFigures>;
  readonly winnerTotal?: string;
  readonly partyB?: string;
  readonly performanceA?: string;
  readonly firstRows?: readonly Cells[];
}

const firstRows = (options: Options): readonly Cells[] => [
  figures("M", "45", "GEN", "AIADMK", "3000", "1E+", options.winnerTotal ?? "4068"),
  ranked(1, "CANDIDATE A, B"),
  [[460, "03"]],
  figures("F", "51", "SC", options.partyB ?? "TPB(ML)(", "2990", "10", "3000"),
  ranked(2, "CANDIDATE C LONG"),
  [
    [85, "NAME"],
    [350, options.partyB === undefined ? "L)" : ""],
  ],
  figures("M", "33", "GEN", "IND", "15", "17", "32"),
  ranked(3, "CANDIDATE D"),
  [[225, "TOTAL: 6005 1095 7100"]],
];

const pagesFor = (options: Options = {}): PdfPage[] => {
  const pages: (readonly Cells[])[] = [
    [
      [
        [
          137,
          "Election Commission of India-State Elections 2006, to the Legislative Assembly of Tamil Nadu",
        ],
      ],
      [[124, "LIST OF PARTICIPATING POLITICAL PARTIES"]],
      [[94, "PARTYTYPE ABBREVIATION PARTY"]],
      [[97, "STATE PARTIES"]],
      [[145, "1 . AIADMK TEST PARTY A"]],
      [[145, "2 . TPB TEST PARTY B"]],
      [[97, "REGISTERED(Unrecognised ) PARTIES"]],
      [[145, "3 . TPB(ML)(L) TEST PARTY B (L)"]],
    ],
    [
      [[91, "STATE ELECTIONS - INDIA, 2001 LIST OF PARTICIPATING POLITICAL PARTIES"]],
      [[97, "INDEPENDENTS"]],
      [[141, "4 . IND Independent"]],
      pageNumber("2"),
    ],
    [TITLE, [[236, "HIGHLIGHTS"]], [[62, "1. NO. OF CONSTITUENCIES"]]],
    [
      TITLE,
      [[157, "LIST OF SUCCESSFUL CANDIDATES"]],
      [
        [132, "CONSTITUENCY"],
        [271, "WINNER"],
        [462, "SEX"],
        [489, "PARTY"],
      ],
      [
        [122, "1."],
        [133, "TESTPUR"],
        [180, "(SC)"],
        [271, "CANDIDATE A, B"],
        [464, "M"],
        [489, "AIADMK"],
      ],
      pageNumber("5"),
    ],
    [
      [
        [132, "CONSTITUENCY"],
        [271, "WINNER"],
        [462, "SEX"],
        [489, "PARTY"],
      ],
      [
        [122, "2."],
        [133, "SAMPLE NAGAR"],
        [271, "CANDIDATE K P K"],
        [464, "M"],
        [489, "TPB"],
      ],
      pageNumber("6"),
    ],
    [
      TITLE,
      [[129, "PERFORMANCE OF POLITICAL PARTIES"]],
      [[88, "PARTY SEATS VOTES POLLED VOTE % IN"]],
      [[44, "STATE PARTIES"]],
      [[56, options.performanceA ?? "1 . AIADMK 2 1 0 4469 55.15% 55.15%"]],
      [[56, "2 . TPB 1 1 0 602 7.43% 60.02%"]],
      [[83, "Sub - Total 3 2 0 5071 62.58%"]],
      [[44, "REGISTERED UNRECOGNISED PARTIES"]],
      [[56, "3 . TPB(ML)(L) 1 0 0 3000 37.02% 42.25%"]],
      [[44, "INDEPENDENTS"]],
      [[56, "4 . IND 1 0 1 32 0.39% 0.45%"]],
      [[119, "Grand Total : 5 2 1 8103"]],
      pageNumber("12"),
    ],
    summaryPage({ ...FIRST, runnerUp: "TPB(ML)(L) CANDIDATE C LONG NAME 3000", ...options.first }),
    ...(options.extraSummary === undefined
      ? []
      : [summaryPage({ ...FIRST, ...options.extraSummary })]),
    summaryPage({ ...SECOND, ...options.second }),
    detailedPage("1. TESTPUR (SC)", options.firstRows ?? firstRows(options)),
    detailedPage("2. SAMPLE NAGAR", [
      figures("M", "49", "GEN", "TPB", "600", "2", "602", "K P K"),
      ranked(1, "CANDIDATE"),
      figures("M", "60", "GEN", "AIADMK", "400", "1", "401"),
      ranked(2, "CANDIDATE F"),
      [[225, "TOTAL: 1000 3 1003"]],
    ]),
  ];
  return pages.map((lines, index) => ({
    page: index + 1,
    lines: lines.map((line, position) => ({
      y: 800 - position * 12,
      cells: line
        .filter(([, text]) => text !== "")
        .map(([x, text]) => ({ x, right: x + 10, text })),
    })),
  }));
};

const parse = (options: Options = {}, misprints?: Report2006Misprints) =>
  parseReport2006(pagesFor(options), misprints);

describe("parseReport2006", () => {
  it("reads one seat per page with the electors of its summary page", () => {
    const { detailed, winners } = parse();
    expect(detailed.constituencies).toMatchObject([
      {
        number: 1,
        name: "TESTPUR",
        reservationSuffix: "SC",
        electors: 10000,
        nota: null,
        printedTotal: { generalVotes: 6005, postalVotes: 1095, totalVotes: 7100 },
      },
      { number: 2, name: "SAMPLE NAGAR", reservationSuffix: null, electors: 10000 },
    ]);
    expect(detailed.constituencies[0]?.candidates[1]).toMatchObject({
      fileRank: 2,
      sex: "F",
      age: 51,
      category: "SC",
      votes: { generalVotes: 2990, postalVotes: 10, totalVotes: 3000 },
      sourcePage: 9,
      sourceRow: 9,
    });
    expect(winners.map((winner) => winner.candidateName)).toEqual([
      "CANDIDATE A, B",
      "CANDIDATE K P K",
    ]);
  });

  it("joins a wrapped party and name, and a name part raised onto the votes line", () => {
    const [first, second] = parse().detailed.constituencies;
    expect(first?.candidates[1]).toMatchObject({
      name: "CANDIDATE C LONG NAME",
      partyAbbreviation: "TPB(ML)(L)",
    });
    expect(second?.candidates[0]?.name).toBe("CANDIDATE K P K");
  });

  it("works out a postal count printed as 1E+03 from the total", () => {
    const [first] = parse().detailed.constituencies;
    expect(first?.candidates[0]?.votes).toEqual({
      generalVotes: 3000,
      postalVotes: 1068,
      totalVotes: 4068,
    });
    expect(() => parse({ winnerTotal: "4568" })).toThrow(
      /print as 1E\+03, total less general is 1568/,
    );
  });

  it("feeds the shared checks, which still want all 234 seats", () => {
    expect(() => assembleResults({ ...parse(), summaries: null })).toThrow(
      /expected 234 constituencies, found 2/,
    );
  });

  it("rejects a candidate whose party disagrees with the performance table", () => {
    expect(() => parse({ partyB: "TPB" })).toThrow(/party TPB contested, performance table/);
    expect(() => parse({ performanceA: "1 . AIADMK 2 1 0 4470 55.15% 55.15%" })).toThrow(
      /party AIADMK votes, performance table/,
    );
  });

  it("rejects a summary page whose own figures do not add up", () => {
    expect(() => parse({ first: { voters: 7106 } })).toThrow(/votes add up to 7105 from 7106/);
  });

  it("rejects a runner-up that differs from the summary page", () => {
    expect(() => parse({ second: { runnerUp: "ADMK CANDIDATE G 401" } })).toThrow(/rank 2 name/);
    expect(() => parse({ second: { runnerUp: "TPB CANDIDATE F 401" } })).toThrow(/rank 2 party/);
  });

  it("accepts different summary votes or margins only for listed seats", () => {
    expect(() => parse({ second: { valid: 990 } })).toThrow(/990 valid votes \(3 postal\)/);
    expect(() => parse({ second: { valid: 990 } }, { summaryVotes: [2] })).not.toThrow();
    expect(() => parse({}, { summaryVotes: [2] })).toThrow(/but the figures agree/);
    expect(() => parse({ second: { margin: 200 } })).toThrow(/margin 200/);
    expect(() => parse({ second: { margin: 200 } }, { summaryMargin: [2] })).not.toThrow();
    expect(() => parse({}, { summaryMargin: [2] })).toThrow(/but the figures agree/);
  });

  it("skips a summary page without a heading only when it is listed", () => {
    const extraSummary = { heading: null, margin: 9 };
    expect(() => parse({ extraSummary })).toThrow(/heading are 8, listed as none/);
    expect(() => parse({ extraSummary }, { summaryPagesWithoutHeading: [8] })).not.toThrow();
    expect(() => parse({}, { summaryPagesWithoutHeading: [8] })).toThrow(
      /heading are none, listed as 8/,
    );
  });

  it("rejects a line it does not know", () => {
    const rows = [...firstRows({}).slice(0, 2), [[268, "77"]] as const, ...firstRows({}).slice(2)];
    expect(() => parse({ firstRows: rows })).toThrow(/unrecognised line "77"/);
  });
});
