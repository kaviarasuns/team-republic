import { afterEach, describe, expect, it, vi } from "vitest";
import { graphemes } from "../src/i18n.ts";

const WORD = "மாதிரிக்கொழுந்து";
const LETTERS = ["மா", "தி", "ரி", "க்", "கொ", "ழு", "ந்", "து"];

describe("graphemes", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("keeps Tamil signs with their letter", () => {
    expect(graphemes(WORD)).toEqual(LETTERS);
  });

  it("does the same in a browser without Intl.Segmenter", () => {
    vi.stubGlobal("Intl", {});
    expect(graphemes(WORD)).toEqual(LETTERS);
  });
});
