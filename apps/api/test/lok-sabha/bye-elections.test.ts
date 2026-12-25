import { describe, expect, it } from "@effect/vitest";
import {
  assembleCard,
  assembleWorkbookResult,
  partyByAbbreviation,
} from "../../src/lok-sabha/assemble-bye-election.ts";
import type { CardByeElection, WorkbookByeElection } from "../../src/lok-sabha/bye-elections.ts";
import {
  byeElectionId,
  LOK_SABHA_BYE_ELECTIONS,
  UNPUBLISHED_BYE_ELECTIONS,
} from "../../src/lok-sabha/bye-elections.ts";
import { readByeCard } from "../../src/lok-sabha/read-bye-card.ts";
import { readByeWorkbook } from "../../src/lok-sabha/read-bye-workbook.ts";
import type { Cell, SheetRow } from "../../src/lok-sabha/spreadsheet.ts";

const sheet = (rows: ReadonlyArray<ReadonlyArray<Cell>>): SheetRow[] =>
  rows.map((cells, index) => ({ sheet: "Sheet", row: index + 1, cells }));

const _ = null;

const election = (fields: Partial<WorkbookByeElection>): WorkbookByeElection => ({
  source: "workbook",
  id: "tn-ls-be-1970-pc05",
  year: 1970,
  seatNumber: 5,
  termElectionId: "tn-ls-1967",
  printedYear: 1970,
  printedSeat: "5-SAMPLE TOWN",
  ...fields,
});

const headings: Cell[][] = [
  [_, _, _, "PC NO./Name", "Winner", _, _, "Runner"],
  [_, "Sr. No. ", "Year ", _, "Party", "Votes", "Name", "Party", "Votes", "Name"],
];
const first = ["T.N", 1, 1970, "5-SAMPLE TOWN", "DMK", 900, "A.ANBU", "INC", 700, "B.BALU"];
const third = [_, _, _, _, _, _, _, "IND", 20, "C.CHITRA"];
const second = [_, 2, 1970, "6-OTHER TOWN", "INC", 50, "D.DEVI", "IND", 40, "E.ELANGO"];

describe("readByeWorkbook", () => {
  it("reads the winner and everyone listed below, and no other state", () => {
    const rows = [
      ...headings,
      ["U.P", 1, 1970, "5-ELSEWHERE", "INC", 9, "X", "IND", 1, "Y"],
      first,
      third,
      second,
      ["W.B", 1, 1970, "7-ELSEWHERE", "INC", 9, "X", "IND", 1, "Y"],
    ];
    const read = readByeWorkbook(sheet(rows), [
      election({}),
      election({ id: "tn-ls-be-1970-pc06", seatNumber: 6, printedSeat: "6-OTHER TOWN" }),
    ]);
    expect(read.map((result) => [result.seatName, result.row, result.candidates])).toEqual([
      [
        "SAMPLE TOWN",
        4,
        [
          { name: "A.ANBU", party: "DMK", votes: 900, row: 4 },
          { name: "B.BALU", party: "INC", votes: 700, row: 4 },
          { name: "C.CHITRA", party: null, votes: 20, row: 5 },
        ],
      ],
      [
        "OTHER TOWN",
        6,
        [
          { name: "D.DEVI", party: "INC", votes: 50, row: 6 },
          { name: "E.ELANGO", party: null, votes: 40, row: 6 },
        ],
      ],
    ]);
  });

  it("applies the corrections listed for a poll", () => {
    const sameParty = [...first.slice(0, 7), "DMK", 700, "B.BALU"];
    const read = (fields: Partial<WorkbookByeElection>) =>
      readByeWorkbook(sheet([...headings, sameParty]), [election(fields)])[0]?.candidates;
    expect(() => read({})).toThrow(/two candidates of DMK/);
    expect(
      read({
        independents: ["B.BALU"],
        winnerName: { printed: "A.ANBU", name: "A. ANBU SELVAN" },
      })?.map(({ name, party }) => [name, party]),
    ).toEqual([
      ["A. ANBU SELVAN", "DMK"],
      ["B.BALU", null],
    ]);
    expect(() =>
      read({ independents: ["B.BALU"], winnerName: { printed: "OTHER", name: "X" } }),
    ).toThrow(/the winner is printed "A.ANBU"/);
  });

  it("stops at a poll that is not listed, another year, or votes out of order", () => {
    expect(() => readByeWorkbook(sheet([...headings, first, second]), [election({})])).toThrow(
      /not listed: row 4/,
    );
    expect(() =>
      readByeWorkbook(sheet([...headings, first]), [election({ printedYear: 1971 })]),
    ).toThrow(/another year/);
    const more = [_, _, _, _, _, _, _, "IND", 800, "C.CHITRA"];
    expect(() => readByeWorkbook(sheet([...headings, first, more]), [election({})])).toThrow(
      /more votes than the candidate above/,
    );
  });
});

describe("parties of a bye-election", () => {
  const adk = {
    key: "abbr:ADMK",
    abbreviation: "ADMK",
    nameEn: "All India Anna Dravida Munnetra Kazhagam",
  };

  it("are the parties of the general election before it, else known by abbreviation only", () => {
    expect(partyByAbbreviation("ADK", [adk])).toBe(adk);
    expect(partyByAbbreviation("INC(I)", [adk])).toMatchObject({ key: "abbr:INC(I)" });
    expect(partyByAbbreviation("XYZ", [adk])).toEqual({
      key: "abbr:XYZ/name-not-printed",
      abbreviation: "XYZ",
      nameEn: null,
    });
  });

  it("give one winner and no invented figures", () => {
    const [result] = readByeWorkbook(sheet([...headings, first, third]), [election({})]);
    const { constituencies } = assembleWorkbookResult(result!, "Lok sabha", []);
    expect(constituencies[0]).toMatchObject({ number: 5, electors: null, notaVotes: null });
    expect(
      constituencies[0]?.candidates.map((c) => [c.rank, c.isWinner, c.generalVotes, c.totalVotes]),
    ).toEqual([
      [1, true, null, 900],
      [2, false, null, 700],
      [3, false, null, 20],
    ]);
  });
});

const card: CardByeElection = {
  source: "card",
  id: "tn-ls-be-2021-pc05",
  year: 2021,
  seatNumber: 5,
  termElectionId: "tn-ls-2019",
  landingUrl: "https://example.test",
  file: { listing: { kind: "old-site", url: "https://example.test" }, fileName: "card.xlsx" },
};

const cardRows = (changes: { readonly [label: string]: Cell } = {}): Cell[][] => {
  const figure = (item: Cell, label: string, value: Cell): Cell[] => [
    item,
    label,
    _,
    _,
    _,
    changes[label] ?? value,
  ];
  return [
    ["BYE Election,2021"],
    ["Parliamentary Constituency of Tamil Nadu, District SAMPLE"],
    ["No. and Name of Parliamentary Constituancy 5 (GEN) Sample Town"],
    figure(4, "Contested", 2),
    figure(4, "Total", 300),
    figure(5, "Votes polled for 'NOTA' on EVM", 4),
    figure(7, "Total valid votes counted from EVM [1-6]", 150),
    figure(4, "Postal votes polled for 'NOTA'", 1),
    figure(6, "Total valid postal votes [1+2-5]", 7),
    figure(3, "Total valid votes [IV(7) + V(6)]", 157),
    figure(4, "Total votes polled for 'NOTA' [IV(5) + V(4)]", 5),
    figure(5, "Date(s) Of Poll", "06-04-2021"),
    figure(10, "Whether this is Bye election\nor Countermanded election? Yes/No", "Yes"),
    ["SL. No.", "Name"],
    [_, _, _, _, _, _, _, "11 : North", "12 : South"],
    [1, "ANBU", "male", 40, "general", "Sample Party", "Hand", 60, 40, 5, 105],
    [2, "BALU", "male", 50, "general", "Independent", "Pot", 30, 20, 2, 52],
    ["Total", _, _, _, _, _, _, 90, 60, 7, 157],
    ["AC", "AC Name", "Total Male", "Total"],
    [11, "North", 80, 160],
    [12, "South", 70, 140],
  ];
};

describe("readByeCard", () => {
  it("reads the votes in each Assembly seat", () => {
    const { assembled, segments } = assembleCard(card, readByeCard(sheet(cardRows()), card), []);
    const [seat] = assembled.constituencies;
    expect(seat).toMatchObject({
      number: 5,
      nameEn: "Sample Town",
      reservation: "GEN",
      electors: 300,
      notaVotes: 5,
    });
    expect(
      seat?.candidates.map((c) => [c.nameEn, c.partyKey, c.generalVotes, c.postalVotes]),
    ).toEqual([
      ["ANBU", "name:sample party", 100, 5],
      ["BALU", null, 50, 2],
    ]);
    expect(
      segments.map((s) => [s.acNumber, s.electors, s.votes.map((vote) => vote.evmVotes)]),
    ).toEqual([
      [11, 160, [60, 30]],
      [12, 140, [40, 20]],
    ]);
  });

  it.each([
    ["Total valid votes [IV(7) + V(6)]", 158, /does not match the card's own figures/],
    ["Total votes polled for 'NOTA' [IV(5) + V(4)]", 6, /NOTA votes do not add up/],
    ["Total", 301, /electors do not add up/],
    ["Date(s) Of Poll", "06-04-2020", /not in 2021/],
    ["Whether this is Bye election\nor Countermanded election? Yes/No", "No", /not of a bye/],
  ])("stops when %s is %s", (label, value, message) => {
    expect(() => readByeCard(sheet(cardRows({ [label]: value })), card)).toThrow(message);
  });
});

describe("the list of bye-elections", () => {
  it("has ids made of the year and the seat, each once", () => {
    const ids = LOK_SABHA_BYE_ELECTIONS.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toEqual(
      LOK_SABHA_BYE_ELECTIONS.map((entry) => byeElectionId(entry.year, entry.seatNumber)),
    );
  });

  it("does not call a stored result unpublished", () => {
    const stored = LOK_SABHA_BYE_ELECTIONS.map((e) => `${e.termElectionId} ${e.seatNumber}`);
    for (const missing of UNPUBLISHED_BYE_ELECTIONS) {
      expect(stored).not.toContain(`${missing.termElectionId} ${missing.seatNumber}`);
    }
  });
});
