import type { Election, ElectionId, ElectionMap } from "@team-republic/contracts";
import { AsyncResult, AtomRegistry } from "effect/reactivity";
import { describe, expect, it } from "vitest";
import {
  electionMapAtom,
  electionsAtom,
  latestElectionMapAtom,
  shownElectionMapAtom,
} from "../src/index.ts";

const election = (year: number): Election => ({
  id: `tn-ae-${year}` as ElectionId,
  house: "assembly",
  kind: "general",
  name: { en: `Election ${year}`, ta: null },
  year,
});
const mapOf = (year: number): ElectionMap => ({
  election: election(year),
  constituencies: [],
  partySeatTotals: [],
});

const shownIn = (
  elections: AsyncResult.AsyncResult<{ readonly elections: ReadonlyArray<Election> }, string>,
  year: number,
) => {
  const registry = AtomRegistry.make({
    initialValues: [
      [electionsAtom, elections],
      [latestElectionMapAtom, AsyncResult.success(mapOf(2026))],
      [electionMapAtom(election(2021).id), AsyncResult.success(mapOf(2021))],
    ],
  });
  const result = registry.get(shownElectionMapAtom(election(year).id));
  return AsyncResult.isSuccess(result) ? result.value.election.year : result._tag;
};

describe("shownElectionMapAtom", () => {
  const list = AsyncResult.success({ elections: [election(2026), election(2021)] });

  it("reuses the latest results when the latest election is asked for by its id", () => {
    expect(shownIn(list, 2026)).toBe(2026);
  });

  it("shows the election asked for when it is an older one", () => {
    expect(shownIn(list, 2021)).toBe(2021);
  });

  it("still shows the election asked for when the list of elections fails", () => {
    expect(shownIn(AsyncResult.fail("offline"), 2021)).toBe(2021);
  });
});
