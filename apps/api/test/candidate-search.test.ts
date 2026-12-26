import { describe, expect, it } from "vite-plus/test";
import { isInitial, searchWords } from "../src/elections/candidate-search.ts";

describe("searchWords", () => {
  it("splits on dots, spaces and symbols, and keeps Tamil vowel signs", () => {
    expect(searchWords("M.K. Stalin")).toEqual(["m", "k", "stalin"]);
    expect(searchWords("(.*) \\m%_ கும்மிடிபூண்டி")).toEqual(["m", "கும்மிடிபூண்டி"]);
    expect(searchWords("  ")).toEqual([]);
  });

  it("joins split vowel signs and drops invisible joiners", () => {
    expect(searchWords("கனிம\u0bc6\u0bbeழி")).toEqual(["கனிமொழி"]);
    expect(searchWords("லக்\u200cஷ்மி")).toEqual(["லக்ஷ்மி"]);
  });
});

describe("isInitial", () => {
  it("counts one letter with its vowel sign as an initial", () => {
    expect(["m", "க", "மு"].every(isInitial)).toBe(true);
    expect(["mk", "எஸ்", "மணி"].some(isInitial)).toBe(false);
  });
});
