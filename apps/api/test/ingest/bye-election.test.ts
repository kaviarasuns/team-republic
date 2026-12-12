import { describe, expect, it } from "@effect/vitest";
import {
  assembleByeElection,
  normalisePartyName,
  type PartyList,
  resolvePartyAbbreviation,
} from "../../src/ingest/assemble-bye-election.ts";
import {
  byeElectionId,
  TN_ASSEMBLY_BYE_ELECTIONS,
  TN_ASSEMBLY_ELECTIONS,
  type TnAssemblyByeElection,
} from "../../src/ingest/elections.ts";
import { newWorkbook } from "../../src/ingest/excel.ts";
import { parseByeElection } from "../../src/ingest/parse-bye-election.ts";

// Synthetic fixture. These names and numbers are not election results.

interface CardCandidate {
  readonly name: string;
  readonly party: string;
  readonly evm: number;
  readonly postal: number;
}

interface CardOptions {
  readonly number?: number;
  readonly title?: string;
  readonly pollDate?: string;
  readonly isBye?: string;
  readonly contested?: number;
  readonly candidates?: readonly CardCandidate[];
  readonly nota?: readonly [number, number];
  /** Overrides the TOTAL row [evm, postal, total]. */
  readonly totalRow?: readonly [number, number, number] | null;
}

const DEFAULT_CANDIDATES: readonly CardCandidate[] = [
  { name: "CANDIDATE A", party: "Test Party A", evm: 500, postal: 10 },
  { name: "CANDIDATE B", party: "Test  party b", evm: 300, postal: 5 },
  { name: "CANDIDATE C", party: "Independent", evm: 40, postal: 0 },
  { name: "CANDIDATE D", party: "Unlisted People's Party", evm: 20, postal: 1 },
];

const indexCard = (options: CardOptions = {}) => {
  const candidates = options.candidates ?? DEFAULT_CANDIDATES;
  const [notaEvm, notaPostal] = options.nota ?? [7, 1];
  const evm = candidates.reduce((sum, c) => sum + c.evm, 0);
  const postal = candidates.reduce((sum, c) => sum + c.postal, 0);
  const workbook = newWorkbook();
  const sheet = workbook.addWorksheet("Sheet1");
  sheet.addRow(["Index Card"]);
  sheet.addRow([options.title ?? "BYE Election,2024"]);
  sheet.addRow(["Assembly Constituency of Tamil Nadu, District Test District"]);
  sheet.addRow([`No. and Name of Assembly Constituancy ${options.number ?? 42} (SC) TEST AC`]);
  sheet.addRow(["I"]);
  sheet.addRow([4, "Contested", "", "", "", options.contested ?? candidates.length]);
  sheet.addRow(["II"]);
  sheet.addRow([4, "Total", 1000, 2, 8, 1010]);
  sheet.addRow(["IV"]);
  sheet.addRow([5, "Votes polled for 'NOTA'", "", "", "", notaEvm]);
  sheet.addRow([7, "Total valid votes polled on EVM", "", "", "", evm]);
  sheet.addRow(["V"]);
  sheet.addRow([4, "Postal votes polled for NOTA", "", "", "", notaPostal]);
  sheet.addRow([6, "Total valid postal votes", "", "", "", postal]);
  sheet.addRow(["VI"]);
  sheet.addRow([3, "Total valid votes", "", "", "", evm + postal]);
  sheet.addRow([4, "Total votes for NOTA", "", "", "", notaEvm + notaPostal]);
  sheet.addRow(["VII"]);
  sheet.addRow([5, "Date(s) Of Poll", "", "", "", options.pollDate ?? "19-04-2024"]);
  sheet.addRow([
    10,
    "Whether this is Bye election or Countermanded election?",
    "",
    "",
    "",
    options.isBye ?? "Yes",
  ]);
  sheet.addRow(["VIII."]);
  sheet.addRow([
    "SL. No.",
    "Name of the Contesting Candidates(in Block Letters)",
    "Sex(Male/Female/Third Gender)",
    "Age(Years)",
    "Category (Gen./SC/ST)",
    "Full name of the Party",
    "Election Symbol Alloted",
    "Valid Votes Polled",
    "Valid Votes Polled",
    "Valid Votes Polled",
  ]);
  sheet.addRow(["", "", "", "", "", "", "", "Counted from EVM", "Postal", "Total"]);
  candidates.forEach((c, index) =>
    sheet.addRow([
      index + 1,
      c.name,
      "MALE",
      40,
      "SC",
      c.party,
      c.party === "Independent" ? "" : "Symbol",
      c.evm,
      c.postal,
      c.evm + c.postal,
    ]),
  );
  if (options.totalRow !== null) {
    sheet.addRow([
      "TOTAL",
      "",
      "",
      "",
      "",
      "",
      "",
      ...(options.totalRow ?? [evm, postal, evm + postal]),
    ]);
    sheet.addRow(["Disclaimer"]);
  }

  return workbook;
};

const expected: TnAssemblyByeElection = {
  id: "tn-be-2024-04-ac042",
  year: 2024,
  month: 4,
  constituencyNumber: 42,
  termElectionId: "test-2021",
  landingUrl: "https://example.test/bye",
  listing: { kind: "report-index", url: "https://example.test/listing" },
  report: "Test AC",
};

const lists: readonly PartyList[] = [
  {
    electionId: "test-2021",
    parties: [
      { abbreviation: "TPA", name: "Test Party A", sourceSheet: "Sheet1", sourceRow: 3 },
      { abbreviation: "IND", name: "Independent", sourceSheet: "Sheet1", sourceRow: 9 },
    ],
  },
  {
    electionId: "test-2016",
    parties: [
      { abbreviation: "TPA-OLD", name: "Test Party A", sourceSheet: "Sheet1", sourceRow: 3 },
      { abbreviation: "TPB", name: "Test Party B", sourceSheet: "Sheet1", sourceRow: 4 },
    ],
  },
];

describe("parseByeElection", () => {
  it("reads the constituency, poll date, NOTA and candidate rows", () => {
    const parsed = parseByeElection(indexCard());
    expect(parsed).toMatchObject({
      year: 2024,
      district: "Test District",
      number: 42,
      name: "TEST AC",
      reservation: "SC",
      constituencyRow: 4,
      contested: 4,
      electors: 1010,
      notaEvm: 7,
      notaPostal: 1,
      notaTotal: 8,
      pollDate: { year: 2024, month: 4, day: 19 },
      isByeElection: "Yes",
      printedTotal: { evmVotes: 860, postalVotes: 16, totalVotes: 876 },
    });
    expect(
      parsed.candidates.map((c) => [c.serial, c.name, c.partyName, c.symbol, c.totalVotes]),
    ).toEqual([
      [1, "CANDIDATE A", "Test Party A", "Symbol", 510],
      [2, "CANDIDATE B", "Test  party b", "Symbol", 305],
      [3, "CANDIDATE C", null, null, 40],
      [4, "CANDIDATE D", "Unlisted People's Party", "Symbol", 21],
    ]);
  });

  it("rejects a poll date that is not DD-MM-YYYY", () => {
    expect(() => parseByeElection(indexCard({ pollDate: "April 2024" }))).toThrow(/DD-MM-YYYY/);
  });

  it("rejects a card with no TOTAL row", () => {
    expect(() => parseByeElection(indexCard({ totalRow: null }))).toThrow(/no TOTAL row/);
  });
});

describe("assembleByeElection", () => {
  it("ranks by votes, takes NOTA from VI(4) and resolves party names through the lists", () => {
    const assembled = assembleByeElection(parseByeElection(indexCard()), expected, lists);
    const [seat] = assembled.constituencies;
    expect(seat).toMatchObject({
      number: 42,
      nameEn: "TEST AC",
      reservation: "SC",
      districtEn: "Test District",
      electors: 1010,
      notaVotes: 8,
      sourceRow: 4,
    });
    expect(seat?.candidates[0]?.symbol).toBe("Symbol");
    expect(seat?.candidates.map((c) => [c.nameEn, c.rank, c.isWinner, c.partyKey])).toEqual([
      ["CANDIDATE A", 1, true, "abbr:TPA"],
      ["CANDIDATE B", 2, false, "abbr:TPB"],
      ["CANDIDATE C", 3, false, null],
      ["CANDIDATE D", 4, false, "name:unlisted people's party"],
    ]);
    expect(assembled.parties.map((p) => [p.key, p.abbreviation])).toEqual([
      ["abbr:TPA", "TPA"],
      ["abbr:TPB", "TPB"],
      ["name:unlisted people's party", null],
    ]);
  });

  it("rejects a card for another AC", () => {
    const parsed = parseByeElection(indexCard({ number: 43 }));
    expect(() => assembleByeElection(parsed, expected, lists)).toThrow(/the file is for AC 43/);
  });

  it("rejects a poll month that differs from the configuration", () => {
    const parsed = parseByeElection(indexCard({ pollDate: "19-05-2024" }));
    expect(() => assembleByeElection(parsed, expected, lists)).toThrow(/poll month is 5/);
  });

  it("rejects a countermanded poll", () => {
    const parsed = parseByeElection(indexCard({ isBye: "No" }));
    expect(() => assembleByeElection(parsed, expected, lists)).toThrow(/VII\(10\)/);
  });

  it("rejects a TOTAL row that differs from the candidate rows", () => {
    const parsed = parseByeElection(indexCard({ totalRow: [861, 16, 877] }));
    expect(() => assembleByeElection(parsed, expected, lists)).toThrow(/candidate rows sum to/);
  });

  it("rejects a Contested count that differs from the table", () => {
    const parsed = parseByeElection(indexCard({ contested: 5 }));
    expect(() => assembleByeElection(parsed, expected, lists)).toThrow(/5 contested/);
  });

  it("rejects candidates out of vote order", () => {
    const parsed = parseByeElection(
      indexCard({
        candidates: [
          { name: "CANDIDATE A", party: "Independent", evm: 10, postal: 0 },
          { name: "CANDIDATE B", party: "Independent", evm: 20, postal: 0 },
        ],
      }),
    );
    expect(() => assembleByeElection(parsed, expected, lists)).toThrow(/more votes than serial 1/);
  });

  it("rejects a tie for first place", () => {
    const parsed = parseByeElection(
      indexCard({
        candidates: [
          { name: "CANDIDATE A", party: "Independent", evm: 20, postal: 0 },
          { name: "CANDIDATE B", party: "Independent", evm: 20, postal: 0 },
        ],
      }),
    );
    expect(() => assembleByeElection(parsed, expected, lists)).toThrow(/tie for first place/);
  });
});

describe("party name resolution", () => {
  it("normalises case, spacing and curly apostrophes", () => {
    expect(normalisePartyName("  Makkal  Party’s  Front ")).toBe("makkal party's front");
  });

  it("prefers the first list and rejects a list giving one name two abbreviations", () => {
    expect(resolvePartyAbbreviation("TEST PARTY A", lists)).toEqual({
      abbreviation: "TPA",
      listedName: "Test Party A",
      electionId: "test-2021",
    });
    expect(resolvePartyAbbreviation("Nobody's Party", lists)).toBeNull();
    const ambiguous: PartyList[] = [
      {
        electionId: "x",
        parties: [
          { abbreviation: "A1", name: "Same Name", sourceSheet: "S", sourceRow: 1 },
          { abbreviation: "A2", name: "same name", sourceSheet: "S", sourceRow: 2 },
        ],
      },
    ];
    expect(() => resolvePartyAbbreviation("Same Name", ambiguous)).toThrow(
      /more than one abbreviation/,
    );
  });
});

describe("configured bye-elections", () => {
  it("use ids of the form tn-be-<yyyy>-<mm>-ac<nnn> and a configured general election as term", () => {
    const generals = new Map(TN_ASSEMBLY_ELECTIONS.map((election) => [election.id, election]));
    for (const bye of TN_ASSEMBLY_BYE_ELECTIONS) {
      expect(bye.id).toBe(byeElectionId(bye.year, bye.month, bye.constituencyNumber));
      const term = generals.get(bye.termElectionId);
      expect(term, `${bye.id} term`).toBeDefined();
      expect(term!.year).toBeLessThanOrEqual(bye.year);
      const nextGeneral = TN_ASSEMBLY_ELECTIONS.filter((g) => g.year > term!.year).sort(
        (a, b) => a.year - b.year,
      )[0];
      if (nextGeneral !== undefined) expect(bye.year).toBeLessThanOrEqual(nextGeneral.year);
    }
    expect(byeElectionId(2023, 2, 98)).toBe("tn-be-2023-02-ac098");
  });
});
