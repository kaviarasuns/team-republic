import { describe, expect, it } from "vitest";
import {
  matchConstituency,
  nameKey,
  nameSimilarity,
  shareLongToken,
  squash,
} from "../../src/photos/match.ts";

// Synthetic names in the shapes the two ECI sources print; none is a real candidate.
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
