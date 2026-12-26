import type { Election, ElectionId, ElectionMap } from "@team-republic/contracts";
import { describe, expect, it } from "vitest";
import { latestAssemblyElections, latestSeatResults } from "../src/latest-results.ts";

const election = (id: string, kind: Election["kind"], year: number): Election => ({
  id: id as ElectionId,
  house: "assembly",
  kind,
  year,
  name: { en: id, ta: null },
});

const map = (of: Election, ...numbers: ReadonlyArray<number>) =>
  ({
    election: of,
    constituencies: numbers.map((number) => ({ constituency: { number } })),
  }) as unknown as ElectionMap;

const general = election("2026", "general", 2026);
const bye = election("2026-10", "bye", 2026);

describe("latestAssemblyElections", () => {
  it("is the latest general election, then the bye-elections after it, oldest first", () => {
    const older = [election("2025-02", "bye", 2025), election("2021", "general", 2021)];
    const later = election("2028-02", "bye", 2028);
    expect(latestAssemblyElections([later, general, bye, ...older])).toEqual([general, bye, later]);
    expect(latestAssemblyElections([])).toEqual([]);
  });
});

describe("latestSeatResults", () => {
  it("takes a seat's bye-election over the general election", () => {
    const results = latestSeatResults([map(general, 34, 35), map(bye, 35)]);
    expect([...results].map(([number, result]) => [number, result.election.id])).toEqual([
      [34, "2026"],
      [35, "2026-10"],
    ]);
  });
});
