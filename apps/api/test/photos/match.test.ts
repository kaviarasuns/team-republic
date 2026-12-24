import { describe, expect, it } from "vitest";
import {
  matchConstituency,
  matchNamesakesByAge,
  namesakeListings,
  nameKey,
  nameSimilarity,
  shareLongToken,
  squash,
} from "../../src/photos/match.ts";

describe("name normalisation", () => {
  it("ignores case, dots, spacing and the order of initials", () => {
    expect(nameKey("K.Velmani")).toBe(nameKey("VELMANI K"));
    expect(nameKey("Velmani. K.")).toBe(nameKey("k velmani"));
    expect(nameKey("A.b. Kumaran")).toBe(nameKey("KUMARAN A.B."));
    expect(nameKey("Kumaran A")).not.toBe(nameKey("Kumaran B"));
  });

  it("scores split and joined names as similar, different people as not", () => {
    expect(nameSimilarity("Tamilkumaran S", "S. TAMIL KUMARAN")).toBeGreaterThan(0.85);
    expect(nameSimilarity("Arivalan R", "Senthurpandi R")).toBeLessThan(0.4);
  });

  it("finds a shared non-initial token", () => {
    expect(shareLongToken("T. J. Velmani", "Velmani T.j")).toBe(true);
    expect(shareLongToken("A. Velmani", "A. Kumaran")).toBe(false);
  });

  it("squashes constituency and party names", () => {
    expect(squash("TEST NAGAR (NORTH)")).toBe(squash("Test Nagar (north)"));
  });
});

describe("matchConstituency", () => {
  const candidate = (id: string, name: string, party: string | null = null) => ({
    id,
    name,
    party,
  });
  const listing = (name: string, party: string | null = null) => ({ name, party, value: name });

  it("matches names that differ only in format", () => {
    const result = matchConstituency(
      [candidate("1", "Velmani. K", "Test Party"), candidate("2", "A.b. Kumaran")],
      [listing("KUMARAN A.B."), listing("K. VELMANI", "TEST PARTY")],
    );
    expect(result.matched.map((m) => [m.candidateId, m.listing.name, m.rule])).toEqual([
      ["1", "K. VELMANI", "name"],
      ["2", "KUMARAN A.B.", "name"],
    ]);
    expect(result.unmatchedCandidates).toEqual([]);
  });

  it("uses the party to separate namesakes", () => {
    const result = matchConstituency(
      [candidate("1", "Velmani K", "Test Party"), candidate("2", "Velmani K")],
      [listing("VELMANI K"), listing("VELMANI K", "Test Party")],
    );
    expect(Object.fromEntries(result.matched.map((m) => [m.candidateId, m.listing.party]))).toEqual(
      {
        "1": "Test Party",
        "2": null,
      },
    );
  });

  it("leaves namesake independents unmatched rather than guess", () => {
    const result = matchConstituency(
      [candidate("1", "Velmani K"), candidate("2", "Velmani K")],
      [listing("VELMANI K"), listing("VELMANI K")],
    );
    expect(result.matched).toEqual([]);
    expect(result.unmatchedCandidates).toHaveLength(2);
  });

  it("matches the only candidate of a party when the spelling differs a little", () => {
    const result = matchConstituency(
      [candidate("1", "Senthil Kumaar R", "Test Party")],
      [listing("R. SENTHILKUMAR", "Test Party")],
    );
    expect(result.matched.map((m) => m.rule)).toEqual(["party"]);
  });

  it("does not match a party's candidate to a different person of that party", () => {
    const result = matchConstituency(
      [candidate("1", "Arivalan R", "Test Party")],
      [listing("SENTHURPANDI M", "Test Party")],
    );
    expect(result.matched).toEqual([]);
  });

  it("matches a joined name to a split one by similarity", () => {
    const result = matchConstituency(
      [candidate("1", "Tamilkumaran S")],
      [listing("S. TAMIL KUMARAN")],
    );
    expect(result.matched.map((m) => m.rule)).toEqual(["similar"]);
  });
});

describe("matchNamesakesByAge", () => {
  const person = (id: string, name = "Velmani K") => ({ id, name, party: null });
  const entry = (value: string, name = "VELMANI K") => ({ name, party: null, value });
  const run = (
    candidates: Record<string, number | null>,
    listings: Record<string, number | null>,
  ) =>
    matchNamesakesByAge(
      matchConstituency(
        Object.keys(candidates).map((id) => person(id)),
        Object.keys(listings).map((value) => entry(value)),
      ),
      (candidate) => candidates[candidate.id] ?? null,
      (listing) => listings[listing.value] ?? null,
    );

  it("tells namesakes apart when each has a different age in both sources", () => {
    const result = run({ "1": 47, "2": 55 }, { older: 55, younger: 47 });
    expect(result.matched.map((m) => [m.candidateId, m.listing.value, m.rule])).toEqual([
      ["1", "younger", "name+age"],
      ["2", "older", "name+age"],
    ]);
    expect(result.unmatchedCandidates).toEqual([]);
    expect(result.unmatchedListings).toEqual([]);
  });

  it.each([
    ["the same age", { "1": 47, "2": 47 }, { a: 47, b: 47 }],
    ["an age that only one source has", { "1": 47, "2": 55 }, { a: 47, b: 56 }],
    ["a missing age", { "1": 47, "2": 55 }, { a: 47, b: null }],
    ["a different number of people", { "1": 47, "2": 55 }, { a: 47, b: 55, c: 60 }],
  ])("matches none of them on %s", (_, candidates, listings) => {
    const result = run(candidates, listings);
    expect(result.matched).toEqual([]);
    expect(result.unmatchedCandidates).toHaveLength(2);
  });

  it("uses the party as well as the age", () => {
    const stood = (id: string, party: string) => ({ id, name: "Velmani K", party });
    const listed = (value: string, party: string) => ({ name: "VELMANI K", party, value });
    const ages: Record<string, number> = { "1": 47, "2": 55, "3": 60, a: 55, b: 47, c: 60 };
    const result = matchNamesakesByAge(
      {
        matched: [],
        unmatchedCandidates: [
          stood("1", "Test Party"),
          stood("2", "Test Party"),
          stood("3", "Other Party"),
        ],
        unmatchedListings: [
          listed("a", "TEST PARTY"),
          listed("b", "TEST PARTY"),
          listed("c", "Third Party"),
        ],
      },
      (candidate) => ages[candidate.id] ?? null,
      (listing) => ages[listing.value] ?? null,
    );
    expect(result.matched.map((m) => [m.candidateId, m.listing.value])).toEqual([
      ["1", "b"],
      ["2", "a"],
    ]);
    expect(result.unmatchedCandidates.map((c) => c.id)).toEqual(["3"]);
  });

  it("asks only for the profiles of leftover namesakes", () => {
    const rest = matchConstituency(
      [person("1"), person("2"), person("3", "Arivalan R"), person("4", "Kumaran B")],
      [entry("a"), entry("b"), entry("c", "ARIVALAN R"), entry("d", "SENTHURPANDI M")],
    );
    expect(namesakeListings(rest).map((listing) => listing.value)).toEqual(["a", "b"]);
  });
});
