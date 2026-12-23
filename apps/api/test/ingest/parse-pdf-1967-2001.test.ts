import { describe, expect, it } from "vitest";
import { assembleResults } from "../../src/ingest/assemble.ts";
import type { ReportMisprints } from "../../src/ingest/elections.ts";
import { parseReport1967To2001 } from "../../src/ingest/parse-pdf-1967-2001.ts";
import type { PdfPage } from "../../src/ingest/pdf-text.ts";

type Cells = readonly (readonly [x: number, text: string])[];

const YEAR = 1984;
const TITLE: Cells = [
  [134, `Election Commission of India - State Election, ${YEAR}`],
  [335, "to the Legislative Assembly of TAMIL NADU"],
];

const report = (name: string, pages: readonly (readonly Cells[])[]) =>
  pages.map((rows, index): readonly Cells[] => [
    TITLE,
    ...rows,
    [[92, `${name} - Page ${index + 1} of ${pages.length}`]],
    [[314, "250"]],
  ]);

const candidate = (
  rank: number,
  name: string | null,
  party: string,
  votes: number,
  percent: string,
  sex = "M",
): Cells => [
  [143, String(rank)],
  [149, name === null ? "." : `. ${name}`],
  [395, sex],
  [416, party],
  [484, String(votes)],
  [527, `${percent}%`],
];

const seatFooter = (electors: number, voters: number, poll: string, valid: number): Cells => [
  [93, "ELECTORS :"],
  [156, String(electors)],
  [210, "VOTERS :"],
  [265, String(voters)],
  [315, "POLL PERCENTAGE"],
  [398, ":"],
  [408, `${poll}%`],
  [453, "VALID VOTES"],
  [533, String(valid)],
];

interface SummaryFigures {
  readonly electors: number;
  readonly voters: number;
  readonly valid: number;
  readonly rejected: number;
  readonly winner: Cells;
  readonly winnerRest?: Cells;
  readonly runnerUp: Cells;
  readonly margin: number;
}

const summaryPage = (heading: string, figures: SummaryFigures): readonly Cells[] => [
  [[158, "CONSTITUENCY DATA - SUMMARY"]],
  [
    [56, "Field7:"],
    [56, `CONSTITUENCY : ${heading}`],
  ],
  [[62, "I. CANDIDATES"]],
  [[104, "4. CONTESTED"]],
  [[60, "II. ELECTORS"]],
  [[104, `3. TOTAL ${figures.electors - 40} 40 ${figures.electors}`]],
  [[59, "III. ELECTORS WHO VOTED"]],
  [[104, `1. GENERAL ${figures.voters - 10} 10 ${figures.voters}`]],
  [[104, "2. POSTAL 0 0 0"]],
  [[104, `3. TOTAL ${figures.voters - 10} 10 ${figures.voters}`]],
  [[59, "IV. VOTES"]],
  [[104, `1. POLLED ${figures.voters} 50.00% of Total Electors)`]],
  [[104, `2. VALID ${figures.valid}`]],
  [[104, `3. REJECTED ${figures.rejected} 1.00% of Total Votes Polled)`]],
  [[104, "4. MISSING 0"]],
  [[61, "V. POLLING STATIONS"]],
  [[57, "VII. RESULT"]],
  figures.winner,
  ...(figures.winnerRest === undefined ? [] : [figures.winnerRest]),
  figures.runnerUp,
  [
    [88, "MARGIN"],
    [134, ":"],
    [163, `${figures.margin} 20.00% of Total Valid Votes )`],
  ],
];

const placed = (label: string, party: string, name: string, votes: number): Cells => [
  [88, label],
  [134, ":"],
  [162, party],
  [265, name],
  [479, String(votes)],
];

interface Options {
  readonly partyA?: string;
  readonly electors?: number;
  readonly poll?: string;
  readonly rejected?: number;
  readonly summaryValid?: number;
  readonly performanceA?: string;
  readonly detailedPages?: readonly (readonly Cells[])[];
}

const HEADER: Cells = [[139, "No. CANDIDATE SEX PARTY VOTES %"]];

const firstPage = (options: Options): readonly Cells[] => [
  [[240, "DETAILED RESULTS"]],
  HEADER,
  [
    [92, "Constituency"],
    [170, "1"],
    [185, "TESTPUR (SC)"],
  ],
  candidate(1, "CANDIDATE A WITH A", options.partyA ?? "TPA", 600, "60.00"),
  [[156, "LONG NAME"]],
  candidate(2, null, "TPB", 300, "30.00", "F"),
  [[156, "CANDIDATE B"]],
  [[143, "3"]],
];

const secondPage = (options: Options): readonly Cells[] => [
  HEADER,
  candidate(4, "CANDIDATE D", "IND", 50, "5.00"),
  candidate(3, "CANDIDATE C", "IND", 50, "5.00"),
  seatFooter(options.electors ?? 2000, 1010, options.poll ?? "50.50", 1000),
  [
    [92, "Constituency :"],
    [171, "2 . SAMPLE NAGAR"],
  ],
  candidate(1, "CANDIDATE E", "TPB", 500, "50.00"),
  candidate(2, "CANDIDATE F", "TPA", 400, "40.00"),
  candidate(3, "CANDIDATE G", "IND", 100, "10.00"),
  seatFooter(2000, 1010, "50.50", 1000),
];

const pagesFor = (options: Options = {}): PdfPage[] => {
  const second = secondPage(options);
  const swapped = [second[0]!, second[2]!, second[1]!, ...second.slice(3)];
  const rows = [
    ...report("rptListOfParticipatingPoliticalParties", [
      [
        [[127, "LIST OF PARTICIPATING POLITICAL PARTIES"]],
        [[95, "PARTYTYPE ABBREVIATION PARTY"]],
        [[98, "STATE PARTIES"]],
        [
          [146, "1"],
          [153, "."],
          [167, "TPA"],
          [257, "TEST PARTY A"],
        ],
        [
          [146, "2 ."],
          [166, "TPB"],
          [256, "XXX"],
        ],
        [[98, "INDEPENDENTS"]],
        [
          [146, "3 ."],
          [166, "IND"],
          [256, "INDEPENDENT"],
        ],
      ],
    ]),
    ...report("rptListSuccessfulCandidates", [
      [
        [[172, "LIST OF SUCCESSFUL CANDIDATES"]],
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
          [271, "CANDIDATE A WITH A"],
          [464, "M"],
          [489, "TPA"],
        ],
        [[271, "LONG NAME"]],
        [
          [122, "2."],
          [133, "SAMPLE NAGAR"],
          [271, "CANDIDATE E"],
          [464, "M"],
          [489, "TPB"],
        ],
      ],
    ]),
    ...report("rptPerformanceofPoliticalParties", [
      [
        [[131, "PERFORMANCE OF POLITICAL PARTIES"]],
        [[90, "PARTY SEATS VOTES POLLED VOTE % IN"]],
        [[46, "STATE PARTIES"]],
        [[56, options.performanceA ?? "1 . TPA 2 1 0 1000 50.00% 50.00%"]],
        [[56, "2 . TPB 2 1 0 800 40.00% 40.00%"]],
        [[233, "4 2 0 1800 90.00%"]],
        [[46, "INDEPENDENTS"]],
        [[56, "3 . IND 3 0 3 200 10.00% 5.00%"]],
        [[233, "3 0 3 200 10.00%"]],
        [[121, "Grand Total : 7 2 3 2000"]],
      ],
    ]),
    ...report("rptConstituencySummary", [
      summaryPage("1 - TESTPUR (SC)", {
        electors: options.electors ?? 2000,
        voters: 1010,
        valid: options.summaryValid ?? 1000,
        rejected: options.rejected ?? 10,
        winner: placed("Winner", "TPA", "CANDIDATE A WITH A", 600),
        winnerRest: [[265, "LONG NAME"]],
        runnerUp: placed("Runner up", "TPB", "CANDIDATE B", 300),
        margin: 300,
      }),
      summaryPage("2 - SAMPLE NAGAR", {
        electors: 2000,
        voters: 1010,
        valid: options.summaryValid ?? 1000,
        rejected: 10,
        winner: placed("Winner", "TPB", "CANDIDATE E", 500),
        runnerUp: placed("Runner up", "TPA", "CANDIDATE F", 400),
        margin: 100,
      }),
    ]),
    ...report("rptDetailedResults", options.detailedPages ?? [firstPage(options), swapped]),
  ];
  return rows.map((cells, index) => ({
    page: index + 1,
    lines: cells.map((line, position) => ({
      y: 800 - position * 12,
      cells: line.map(([x, text]) => ({ x, right: x + 10, text })),
    })),
  }));
};

const parse = (options: Options = {}, misprints?: ReportMisprints) =>
  parseReport1967To2001(pagesFor(options), YEAR, misprints);

describe("parseReport1967To2001", () => {
  it("reads seats across pages, wrapped names and a rank repeated after a page break", () => {
    const { detailed, winners } = parse();
    const [first, second] = detailed.constituencies;
    expect(first).toMatchObject({
      number: 1,
      name: "TESTPUR",
      reservationSuffix: "SC",
      electors: 2000,
      nota: null,
      printedTotal: { generalVotes: null, postalVotes: null, totalVotes: 1000 },
    });
    expect(
      first?.candidates.map((entry) => [
        entry.fileRank,
        entry.name,
        entry.sex,
        entry.votes.totalVotes,
      ]),
    ).toEqual([
      [1, "CANDIDATE A WITH A LONG NAME", "M", 600],
      [2, "CANDIDATE B", "F", 300],
      [3, "CANDIDATE C", "M", 50],
      [4, "CANDIDATE D", "M", 50],
    ]);
    expect(second).toMatchObject({ number: 2, name: "SAMPLE NAGAR", reservationSuffix: null });
    expect(winners.map((winner) => [winner.constituencyNumber, winner.candidateName])).toEqual([
      [1, "CANDIDATE A WITH A LONG NAME"],
      [2, "CANDIDATE E"],
    ]);
  });

  it("cites the PDF page and line of every candidate", () => {
    const [first] = parse().detailed.constituencies;
    expect(first?.candidates.map((entry) => [entry.sourcePage, entry.sourceRow])).toEqual([
      [6, 5],
      [6, 7],
      [7, 3],
      [7, 4],
    ]);
  });

  it("keeps a party ECI prints as XXX without a name", () => {
    expect(parse().parties.map((party) => [party.abbreviation, party.name])).toEqual([
      ["TPA", "TEST PARTY A"],
      ["TPB", null],
      ["IND", "INDEPENDENT"],
    ]);
  });

  it("feeds the shared checks, which still want all 234 seats", () => {
    expect(() => assembleResults({ ...parse(), summaries: null })).toThrow(
      /expected 234 constituencies, found 2/,
    );
  });

  it("rejects a candidate whose party disagrees with the summary or performance table", () => {
    expect(() => parse({ partyA: "TPB" })).toThrow(/party TPB contested, performance table/);
    expect(() => parse({ performanceA: "1 . TPA 2 1 0 1001 50.00% 50.00%" })).toThrow(
      /party TPA votes, performance table/,
    );
  });

  it("rejects a missing page", () => {
    const pages = pagesFor();
    expect(() => parseReport1967To2001(pages.slice(0, -1), YEAR)).toThrow(/found 1 of 2 pages/);
    expect(() => parseReport1967To2001(pages.toSpliced(-2, 1), YEAR)).toThrow(/expected page 1/);
  });

  it("rejects a report from another year", () => {
    expect(() => parseReport1967To2001(pagesFor(), 1989)).toThrow(/unrecognised line/);
  });

  it("rejects a rank left at the end of a page that the next page does not repeat", () => {
    expect(() => parse({ detailedPages: [firstPage({}), secondPage({})] })).toThrow(
      /rank 4 follows a page ending in 3/,
    );
  });

  it("drops electors only for a seat listed as misprinted", () => {
    const misprinted = { electors: 1000, poll: "101.00" };
    expect(() => parse(misprinted)).toThrow(/1010 voters from 1000 electors/);
    const { detailed } = parse(misprinted, { electorsBelowVoters: [1] });
    expect(detailed.constituencies.map((seat) => seat.electors)).toEqual([null, 2000]);
    expect(() => parse({}, { electorsBelowVoters: [1] })).toThrow(/but the figures agree/);
  });

  it("accepts votes that do not balance only for a listed seat", () => {
    expect(() => parse({ rejected: 25 })).toThrow(/1000 valid \+ 25 rejected/);
    expect(() => parse({ rejected: 25 }, { votesDoNotBalance: [1] })).not.toThrow();
    expect(() => parse({}, { votesDoNotBalance: [1] })).toThrow(/but the figures agree/);
  });

  it("checks the summary's valid votes unless the report is listed as misprinting them", () => {
    expect(() => parse({ summaryValid: 990 })).toThrow(/valid votes/);
    expect(() => parse({ summaryValid: 990 }, { summaryValidVotes: true })).not.toThrow();
    expect(() => parse({}, { summaryValidVotes: true })).toThrow(/but every seat agrees/);
  });
});
