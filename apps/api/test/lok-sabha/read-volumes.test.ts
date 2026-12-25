import { describe, expect, it } from "vitest";
import type { PdfPage } from "../../src/ingest/pdf-text.ts";
import { assembleLokSabha } from "../../src/lok-sabha/assemble.ts";
import { checkCandidateSheet } from "../../src/lok-sabha/check-candidate-sheet.ts";
import type { VolumeLokSabhaElection } from "../../src/lok-sabha/election.ts";
import { readVolumes } from "../../src/lok-sabha/read-volumes.ts";
import type { Cell, SheetRow } from "../../src/lok-sabha/spreadsheet.ts";

type Cells = readonly (readonly [x: number, text: string])[];
type Layout = VolumeLokSabhaElection["layout"];

const STATE = "TESTLAND";
const NEXT_STATE = "UPLAND";

const toPages = (pages: readonly (readonly Cells[])[]): readonly PdfPage[] =>
  pages.map((lines, index) => ({
    page: index + 1,
    lines: lines.map((cells, line) => ({
      y: 800 - line * 12,
      cells: cells.map(([x, text]) => ({ x, right: x + 10, text })),
    })),
  }));

interface Row {
  readonly number: number;
  readonly name: string;
  readonly wrapped?: string;
  readonly party: string;
  readonly general: number;
  readonly postal: number;
  readonly percent: string;
}

interface Seat {
  readonly name: string;
  readonly rows: readonly Row[];
  readonly margin: string;
}

const row = (
  number: number,
  name: string,
  party: string,
  general: number,
  postal: number,
  percent: string,
): Row => ({ number, name, party, general, postal, percent });

const SEATS: readonly Seat[] = [
  {
    name: "SAMPLE NORTH",
    margin: "30.00",
    rows: [
      { ...row(1, "CANDIDATE A WITH A", "A A", 590, 10, "60.00"), wrapped: "LONG NAME" },
      row(2, "CANDIDATE B", "BBB", 300, 0, "30.00"),
      row(3, "CANDIDATE C", "IND", 100, 0, "10.00"),
    ],
  },
  {
    name: "TESTPUR (SC)",
    margin: "20.00",
    rows: [
      row(1, "CANDIDATE D", "BBB", 599, 1, "60.00"),
      row(2, "CANDIDATE E", "A A", 400, 0, "40.00"),
    ],
  },
];

const ELECTORS = 2000;
const REJECTED = 10;
const VALID = 1000;
const VOTERS = VALID + REJECTED;

const votesOf = ({ general, postal }: Row) => general + postal;
const postalOf = (seat: Seat) => seat.rows.reduce((sum, { postal }) => sum + postal, 0);

const candidateLines = (layout: Layout, line: Row): readonly Cells[] => {
  const wrapped = (x: number): readonly Cells[] =>
    line.wrapped === undefined ? [] : [[[x, line.wrapped]]];
  if (layout === "volumes-2004") {
    return [
      [
        [39, String(line.number)],
        [44, "."],
        [52, line.name],
        [236, "F"],
        [273, "45"],
        [315, "GEN"],
        [374, line.party],
        [439, String(line.general)],
        [505, String(line.postal)],
        [542, String(votesOf(line))],
      ],
      ...wrapped(52),
    ];
  }
  return [
    [
      [106, `${line.number} .`],
      [119, line.name],
      [358, "F"],
      [378, line.party],
      [446, String(votesOf(line))],
      [494, `${line.percent}%`],
    ],
    ...wrapped(119),
  ];
};

const seatLines = (layout: Layout, seat: Seat, index: number): readonly Cells[] => [
  [
    [55, "Constituency :"],
    [127, `${index + 1} . ${seat.name}`],
  ],
  ...seat.rows.flatMap((line) => candidateLines(layout, line)),
  layout === "volumes-2004"
    ? [
        [255, "TOTAL:"],
        [437, String(VALID - postalOf(seat))],
        [505, String(postalOf(seat))],
        [541, String(VALID)],
      ]
    : [
        [56, `ELECTORS : ${ELECTORS} VOTERS : ${VOTERS}`],
        [278, "POLL PERCENTAGE : 50.50%"],
        [416, `VALID VOTES : ${VALID}`],
      ],
];

const volumeOne = (layout: Layout, seats: readonly Seat[]) => {
  const header: Cells =
    layout === "volumes-2004"
      ? [[31, "No. CANDIDATES SEX AGE CATEGORY PARTY GENERAL POSTAL TOTAL"]]
      : [[139, "No. CANDIDATE SEX PARTY VOTES %"]];
  const title: Cells = [
    [91, "GENERAL ELECTIONS - INDIA, 1998"],
    [455, "DETAILED RESULTS"],
  ];
  const footer = (page: number): readonly Cells[] => [
    [[483, String(133 + page)]],
    [[91, `rptDetailedResults - ${page} of 2`]],
  ];
  const [first, second] = seats.map((seat, index) => seatLines(layout, seat, index));
  return toPages([
    [
      [[126, "LIST OF PARTICIPATING POLITICAL PARTIES"]],
      [[94, "PARTYTYPE ABBREVIATION PARTY"]],
      [
        [145, "1 ."],
        [166, "AA"],
        [255, "SAMPLE PARTY (A"],
      ],
      [[257, "GROUP)"]],
      [
        [145, "2 ."],
        [166, "BBB"],
        [255, "OTHER SAMPLE PARTY"],
      ],
      [
        [145, "3 ."],
        [166, "BBB"],
        [255, "Other Sample Party"],
      ],
      [
        [145, "4 ."],
        [166, "IND"],
        [255, "INDEPENDENT"],
      ],
    ],
    [
      [[130, "NUMBER AND TYPES OF CONSTITUENCIES"]],
      [[93, `1 . ${STATE} 1 1 0 2`]],
      [[93, `2 . ${NEXT_STATE} 1 0 0 1`]],
    ],
    [
      [[91, "LIST OF SUCCESSFUL CANDIDATES"]],
      [[133, "CONSTITUENCY WINNER PARTY"]],
      [[94, STATE]],
      [
        [123, "1. SAMPLE NORTH"],
        [271, "CANDIDATE A WITH A"],
        [478, "A A"],
      ],
      [[271, "LONG NAME"]],
      [
        [118, "2."],
        [133, "TESTPUR (SC)"],
        [271, "CANDIDATE D"],
        [478, "BBB"],
      ],
      [[94, NEXT_STATE]],
      [[123, "1. ELSEWHERE"]],
    ],
    [
      [[131, "VOTES POLLED IN STATES BY PARTIES"]],
      [
        [118, STATE],
        [211, "2"],
      ],
      [[218, "N A A 2 1 0 1000 50.00%"]],
      [[218, "U BBB 2 1 0 900 45.00%"]],
      [[218, "Z IND 1 0 1 100 5.00%"]],
      [[94, "State/UT total (Contestants, Seats Won, FD in Seats, Valid Votes) : 5 2 1 2000"]],
    ],
    [title, header, [[249, STATE]], ...(first ?? []), ...footer(1)],
    [title, header, [[249, STATE]], ...(second ?? []), [[249, NEXT_STATE]], ...footer(2)],
  ]);
};

const places = (seat: Seat): readonly Cells[] =>
  seat.rows
    .slice(0, 2)
    .map((line, index) => [
      [87, index === 0 ? "Winner" : "Runner up :"],
      ...(index === 0 ? ([[129, ":"]] as const) : []),
      [162, line.party],
      [264, line.name],
      [477, String(votesOf(line))],
    ])
    .flatMap((cells, index): readonly Cells[] => {
      const rest = seat.rows[index]?.wrapped;
      return rest === undefined ? [cells as Cells] : [cells as Cells, [[264, rest]]];
    });

const volumeTwo = (layout: Layout, seats: readonly Seat[]) =>
  toPages(
    seats.map((seat, index): readonly Cells[] => {
      const [winner, runnerUp] = seat.rows.map(votesOf);
      const postal = postalOf(seat);
      return [
        [[151, "CONSTITUENCY DATA - SUMMARY"]],
        [[98, `STATE/UT : ${STATE} CODE : X22`]],
        [
          [69, "CONSTITUENCY :"],
          [163, seat.name],
          [442, String(index + 1)],
        ],
        [[416, "NO :"]],
        [[61, "I. CANDIDATES"]],
        [[104, `4. CONTESTED ${seat.rows.length}`]],
        [[59, "II. ELECTORS"]],
        [[104, `1. GENERAL 1000 990 ${ELECTORS - 10}`]],
        [[104, "2. SERVICE 10"]],
        [[104, `3. TOTAL 1010 990 ${ELECTORS}`]],
        [[57, "III. ELECTORS WHO VOTED"]],
        ...(layout === "volumes-2004"
          ? ([
              [[104, `1. GENERAL ${VOTERS - postal - 4 - 2}`]],
              [[103, "2. PROXY 2"]],
              [[103, `3. POSTAL ${postal + 4}`]],
              [[104, `4. TOTAL ${VOTERS}`]],
              [[278, "50.00 51.00 50.50"]],
              [[55, "III(A). POLLING PERCENTAGE"]],
              [[57, "IV. VOTES"]],
              [[104, "1. REJECTED VOTES (Postal) 4"]],
              [[104, `2. VOTES NOT RETREIVED FROM EVM ${REJECTED - 4}`]],
              [[104, `3. TOTAL VALID VOTES POLLED ${VALID}`]],
            ] satisfies readonly Cells[])
          : ([
              [[104, `1. GENERAL ${VOTERS - 7}`]],
              [[103, "2. POSTAL 7"]],
              [[103, `3. TOTAL ${VOTERS}`]],
              [[57, "IV. VOTES"]],
              [[104, `1. POLLED ${VOTERS} ( 50.50% of Total Electors)`]],
              [[104, `2. VALID ${VALID}`]],
              [[104, `3. REJECTED ${REJECTED - 1} ( 0.89% of Total Votes Polled)`]],
              [[104, "4. MISSING 1"]],
            ] satisfies readonly Cells[])),
        [[56, "VII. RESULT"]],
        ...places(seat),
        [
          [87, "MARGIN"],
          [131, ":"],
          [161, String((winner ?? 0) - (runnerUp ?? 0))],
          [200, "("],
          [206, `${seat.margin}%`],
          [237, "of Total Valid Votes )"],
        ],
      ];
    }),
  );

const election = (layout: Layout, changes: Partial<VolumeLokSabhaElection> = {}) => ({
  layout,
  stateName: STATE,
  misprints: [],
  candidatesNumberedOutOfOrder: [],
  ...changes,
});

const read = (
  layout: Layout,
  changes: Partial<VolumeLokSabhaElection> = {},
  detailed: readonly Seat[] = SEATS,
  summaries: readonly Seat[] = SEATS,
) =>
  readVolumes(
    { one: volumeOne(layout, detailed), two: volumeTwo(layout, summaries) },
    election(layout, changes),
  );

const change = (seat: number, edit: (seat: Seat) => Seat): readonly Seat[] =>
  SEATS.map((entry, index) => (index === seat ? edit(entry) : entry));

const LAYOUTS: readonly Layout[] = ["volumes-1967-1999", "volumes-2004"];

describe.each(LAYOUTS)("the two volumes of an old Lok Sabha report, %s", (layout) => {
  it("reads one state's seats, candidates and winners", () => {
    const reports = read(layout);
    expect(
      reports.seats.map(({ number, name, reservation, electors, validVotes, page }) => [
        number,
        name,
        reservation,
        electors,
        validVotes,
        page,
      ]),
    ).toEqual([
      [1, "SAMPLE NORTH", "GEN", ELECTORS, VALID, 5],
      [2, "TESTPUR", "SC", ELECTORS, VALID, 6],
    ]);
    expect(reports.results.map(({ name, party, total }) => [name, party, total])).toEqual([
      ["CANDIDATE A WITH A LONG NAME", "AA", 600],
      ["CANDIDATE B", "BBB", 300],
      ["CANDIDATE C", "IND", 100],
      ["CANDIDATE D", "BBB", 600],
      ["CANDIDATE E", "AA", 400],
    ]);
    expect(reports.winners[0]).toEqual({
      seat: "SAMPLE NORTH",
      winner: "CANDIDATE A WITH A LONG NAME",
      party: "AA",
      votes: 600,
      runnerUpVotes: 300,
      margin: 300,
    });
  });

  it("keeps one row of a party listed twice, and joins a wrapped party name", () => {
    expect(read(layout).parties.map(({ abbreviation, name }) => [abbreviation, name])).toEqual([
      ["AA", "SAMPLE PARTY (A GROUP)"],
      ["BBB", "OTHER SAMPLE PARTY"],
      ["IND", "INDEPENDENT"],
    ]);
  });

  it("is assembled without Assembly segments, and refuses to run as if it had them", () => {
    const { assembled, segments } = assembleLokSabha(read(layout), 2, false, false);
    expect(segments).toEqual([]);
    expect(assembled.constituencies[1]?.candidates.map((c) => [c.nameEn, c.isWinner])).toEqual([
      ["CANDIDATE D", true],
      ["CANDIDATE E", false],
    ]);
    expect(() => assembleLokSabha(read(layout), 2, false)).toThrow();
  });

  it.each([
    [
      "the votes do not add up",
      /total|valid votes/,
      () =>
        read(
          layout,
          {},
          change(0, (seat) => ({
            ...seat,
            rows: seat.rows.map((line) =>
              line.number === 3 ? { ...line, general: line.general - 1 } : line,
            ),
          })),
        ),
    ],
    [
      "the summary names another runner-up",
      /PC 2, summary runner-up: printed as "SOMEONEELSE"/,
      () =>
        read(
          layout,
          {},
          SEATS,
          change(1, (seat) => ({
            ...seat,
            rows: seat.rows.map((line) =>
              line.number === 2 ? { ...line, name: "SOMEONE ELSE" } : line,
            ),
          })),
        ),
    ],
    [
      "the summary counts other candidates",
      /PC 1, summary contested/,
      () =>
        read(
          layout,
          {},
          SEATS,
          change(0, (seat) => ({ ...seat, rows: seat.rows.slice(0, 2) })),
        ),
    ],
    [
      "a summary page is missing",
      /PC 2: no summary page/,
      () => read(layout, {}, SEATS, SEATS.slice(0, 1)),
    ],
    [
      "a reserved seat is printed without its reservation",
      /TESTLAND SC constituencies/,
      () => {
        const unreserved = change(1, (seat) => ({ ...seat, name: "TESTPUR" }));
        return read(layout, {}, unreserved, unreserved);
      },
    ],
    [
      "a listed misprint is not in the report",
      /PC 1, summary contested/,
      () =>
        read(layout, {
          misprints: [{ seat: 1, figure: "summary contested", printed: 7, correct: 3 }],
        }),
    ],
  ])("stops when %s", (_, message, run) => {
    expect(run).toThrow(message);
  });

  it("accepts a listed misprint only as it is listed", () => {
    const summaries = change(0, (seat) => ({ ...seat, rows: seat.rows.slice(0, 2) }));
    const misprint = { seat: 1, figure: "summary contested", printed: 2, correct: 3 };
    expect(read(layout, { misprints: [misprint] }, SEATS, summaries).seats).toHaveLength(2);
    expect(() =>
      read(layout, { misprints: [{ ...misprint, printed: 5 }] }, SEATS, summaries),
    ).toThrow();
  });
});

describe("votes in the old volumes", () => {
  it("leaves general and postal votes empty when only a total is printed", () => {
    const [old] = read("volumes-1967-1999").results;
    const [later] = read("volumes-2004").results;
    expect(old).toMatchObject({ general: null, postal: null, total: 600, age: null });
    expect(later).toMatchObject({ general: 590, postal: 10, total: 600, age: 45 });
  });

  it("accepts candidate numbers out of order only in the seats listed for it", () => {
    const swapped = change(1, (seat) => ({
      ...seat,
      rows: seat.rows.map((line) => ({ ...line, number: 3 - line.number })),
    }));
    const listed = { candidatesNumberedOutOfOrder: [2] };
    expect(() => read("volumes-1967-1999", {}, swapped)).toThrow(/numbered 2, 1/);
    expect(read("volumes-1967-1999", listed, swapped).results[3]?.name).toBe("CANDIDATE D");
    expect(() => read("volumes-1967-1999", listed)).toThrow(/listed as a misprint/);
  });
});

const sheet = (rows: readonly (readonly Cell[])[]): readonly SheetRow[] =>
  rows.map((cells, index) => ({ sheet: "Sheet", row: index + 1, cells }));

describe("the candidate spreadsheet of 1998, 1999 and 2004", () => {
  const reports = read("volumes-2004");
  const seatOf = (name: string) => reports.seats.find((seat) => seat.name === name);
  const candidates = [
    ["GENERAL ELECTION"],
    [
      "ST_CODE",
      "ST_NAME",
      "PC_NO",
      "CAND_NAME",
      "CAND_SEX",
      "CAND_CATEGORY",
      "PARTYABBRE",
      "TOTVOTPOLL",
    ],
    ["X21", NEXT_STATE, 1, "ANYONE", "M", "GEN", "IND", 1],
    ...reports.results.map((line) => [
      "X22",
      STATE,
      seatOf(line.seat)?.number ?? 0,
      line.name.toLowerCase(),
      line.sex,
      line.category,
      line.party === "AA" ? "A A" : line.party,
      line.total,
    ]),
  ];
  const electors = [
    ["ST_CODE", "ST_NAME", "PC_NO", "PC_NAME", "PC_TYPE", "TOT_ELECTORS", "TOT_CONTESTANT"],
    ["X22", STATE, 1, "Sample North", "GEN", ELECTORS, 3],
    ["X22", STATE, 2, "Testpur", "SC", ELECTORS, 2],
  ];
  const check = (
    candidateRows: readonly (readonly Cell[])[],
    electorRows: readonly (readonly Cell[])[],
  ) =>
    checkCandidateSheet(
      reports,
      { candidates: sheet(candidateRows), electors: sheet(electorRows) },
      STATE,
    );

  it("agrees with the report", () => {
    expect(() => check(candidates, electors)).not.toThrow();
  });

  it.each([
    ["a candidate has other votes", candidates.with(3, [...(candidates[3] ?? []).slice(0, 7), 1])],
    ["a candidate is missing", candidates.slice(0, -1)],
  ])("stops when %s", (_, rows) => {
    expect(() => check(rows, electors)).toThrow();
  });

  it("stops when a constituency has another type", () => {
    const rows = electors.with(2, ["X22", STATE, 2, "Testpur", "GEN", ELECTORS, 2]);
    expect(() => check(candidates, rows)).toThrow();
  });
});
