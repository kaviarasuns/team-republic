import { describe, expect, it } from "@effect/vitest";
import { assembleLokSabha } from "../../src/lok-sabha/assemble.ts";
import type { LokSabhaReports, ResultLine, SegmentLine } from "../../src/lok-sabha/report-lines.ts";

const ACS = 234;

const candidate = (
  row: number,
  name: string,
  party: string,
  general: number,
  postal: number,
): ResultLine => ({
  sheet: "Worksheet",
  row,
  page: null,
  seat: "SAMPLE",
  name,
  party,
  symbol: party === "NOTA" ? null : "Kite",
  sex: null,
  age: null,
  category: null,
  general,
  postal,
  total: general + postal,
});

const VOTES = [
  { name: "ASHA", party: "AAA", each: 20, postal: 9 },
  { name: "BALU", party: "BBB", each: 10, postal: 1 },
  { name: "KUMAR S", party: "IND", each: 2, postal: 0 },
  { name: "KUMAR S", party: "IND", each: 1, postal: 0 },
];

const reports = (): LokSabhaReports => {
  const lines = VOTES.map((v, i) => candidate(i + 4, v.name, v.party, v.each * ACS, v.postal));
  const valid = lines.reduce((total, line) => total + line.total, 0);
  const results = [...lines, candidate(8, "NOTA", "NOTA", 3 * ACS, 2)];
  const segments: SegmentLine[] = Array.from({ length: ACS }, (_, ac) =>
    VOTES.map((v, i) => ({
      sheet: "Worksheet",
      row: 3 + ac * VOTES.length + i,
      page: null,
      seatNumber: 1,
      acNumber: ac + 1,
      acName: `Seat ${ac + 1}`,
      electors: 1000,
      nota: 3,
      candidate: v.name,
      party: v.party,
      votes: v.each,
    })),
  ).flat();
  return {
    results,
    segments,
    unlistedParties: [],
    seatsWithoutWinnerLine: [],
    seats: [
      {
        sheet: "Worksheet",
        row: 8,
        page: null,
        number: 1,
        name: "SAMPLE",
        reservation: "GEN",
        electors: 234_000,
        validVotes: valid,
        polledVotes: 100_000,
      },
    ],
    winners: [
      {
        seat: "SAMPLE",
        winner: "ASHA",
        party: "AAA",
        votes: 20 * ACS + 9,
        runnerUpVotes: 10 * ACS + 1,
        margin: 10 * ACS + 8,
      },
    ],
    parties: [
      { abbreviation: "AAA", name: "Party A", sourceSheet: "Worksheet", sourceRow: 3 },
      { abbreviation: "BBB", name: "Party B", sourceSheet: "Worksheet", sourceRow: 4 },
    ],
  };
};

describe("assembleLokSabha", () => {
  it("joins the reports and leaves NOTA out of the candidates", () => {
    const { assembled, segments } = assembleLokSabha(reports(), 1, true);
    const [seat] = assembled.constituencies;
    expect(seat).toMatchObject({ number: 1, nameEn: "SAMPLE", notaVotes: 3 * ACS + 2 });
    expect(seat?.candidates.map((c) => [c.nameEn, c.rank, c.isWinner])).toEqual([
      ["ASHA", 1, true],
      ["BALU", 2, false],
      ["KUMAR S", 3, false],
      ["KUMAR S", 4, false],
    ]);
    expect(assembled.parties.map((party) => party.abbreviation)).toEqual(["AAA", "BBB"]);
    expect(segments).toHaveLength(ACS);
  });

  it("does not guess which of two namesakes a segment row is about", () => {
    const [segment] = assembleLokSabha(reports(), 1, true).segments;
    expect(segment?.votes.map((vote) => vote.candidateIndex)).toEqual([0, 1, null, null]);
  });

  it.each([
    [
      "a candidate's votes do not add up",
      (r: LokSabhaReports) => ({
        ...r,
        results: r.results.map((line, i) => (i === 0 ? { ...line, total: line.total + 1 } : line)),
      }),
    ],
    [
      "the segments do not add up to the result",
      (r: LokSabhaReports) => ({
        ...r,
        segments: r.segments.map((line, i) => (i === 0 ? { ...line, votes: 21 } : line)),
      }),
    ],
    [
      "the winners list names someone else",
      (r: LokSabhaReports) => ({
        ...r,
        winners: r.winners.map((line) => ({ ...line, winner: "BALU" })),
      }),
    ],
    [
      "a segment lists one candidate twice and another not at all",
      (r: LokSabhaReports) => ({
        ...r,
        segments: r.segments.map((line, i) => {
          if (i === 1) return { ...line, candidate: "ASHA", party: "AAA", votes: 0 };
          if (i === VOTES.length + 1) return { ...line, votes: 20 };
          return line;
        }),
      }),
    ],
    [
      "an Assembly constituency is missing",
      (r: LokSabhaReports) => ({
        ...r,
        segments: r.segments.filter((line) => line.acNumber !== 7),
      }),
    ],
    [
      "the segments print other electors",
      (r: LokSabhaReports) => ({
        ...r,
        segments: r.segments.map((line) => (line.acNumber === 1 ? { ...line, electors: 1 } : line)),
      }),
    ],
    [
      "more votes are counted than were polled",
      (r: LokSabhaReports) => ({
        ...r,
        seats: r.seats.map((seat) => ({ ...seat, polledVotes: 10 })),
      }),
    ],
    [
      "more votes are counted than there are electors",
      (r: LokSabhaReports) => ({
        ...r,
        seats: r.seats.map((seat) => ({ ...seat, electors: ACS })),
        segments: r.segments.map((line) => ({ ...line, electors: 1 })),
      }),
    ],
    ["a seat is missing from the winners list", (r: LokSabhaReports) => ({ ...r, winners: [] })],
    [
      "a party is not in the parties list",
      (r: LokSabhaReports) => ({
        ...r,
        parties: r.parties.slice(1),
      }),
    ],
  ])("stops when %s", (_, change) => {
    expect(() => assembleLokSabha(change(reports()), 1, true)).toThrow();
  });

  it("takes an election as without segments only when none are printed", () => {
    const without = { ...reports(), segments: [] };
    expect(assembleLokSabha(without, 1, true, false).segments).toEqual([]);
    expect(() => assembleLokSabha(without, 1, true)).toThrow();
    expect(() => assembleLokSabha(reports(), 1, true, false)).toThrow();
  });

  it("needs general and postal votes when there are segments to check them with", () => {
    const totals = reports();
    const results = totals.results.map((line) => ({ ...line, general: null, postal: null }));
    expect(() => assembleLokSabha({ ...totals, results }, 1, true)).toThrow();
    const [seat] = assembleLokSabha({ ...totals, results, segments: [] }, 1, true, false).assembled
      .constituencies;
    expect(seat?.candidates[0]).toMatchObject({ generalVotes: null, postalVotes: null });
  });

  it("never accepts one half of a split", () => {
    const half = reports();
    const results = half.results.map((line) => ({ ...line, postal: null }));
    expect(() => assembleLokSabha({ ...half, results, segments: [] }, 1, true, false)).toThrow();
  });
});
