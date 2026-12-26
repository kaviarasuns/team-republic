import { describe, expect, it } from "vite-plus/test";
import { searchWords } from "../src/elections/candidate-search.ts";

describe("searchWords", () => {
  it("splits on dots, spaces and symbols, and keeps Tamil vowel signs", () => {
    expect(searchWords("M.K. Stalin")).toEqual(["m", "k", "stalin"]);
    expect(searchWords("(.*) \\m%_ கும்மிடிபூண்டி")).toEqual(["m", "கும்மிடிபூண்டி"]);
    expect(searchWords("  ")).toEqual([]);
  });
});
