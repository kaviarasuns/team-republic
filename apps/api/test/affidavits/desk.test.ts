import { describe, expect, it } from "@effect/vitest";
import { Schema } from "effect";
import { parseAmountSum } from "../../src/affidavits/amount.ts";
import { DeskEntry, deskState } from "../../src/affidavits/desk-store.ts";
import { parseDeskArgs, sameKey, sameOrigin } from "../../src/affidavits/desk.ts";

describe("parseAmountSum", () => {
  it("adds amounts written the Indian way, and nil words", () => {
    expect(parseAmountSum("12,34,567")).toBe(1_234_567);
    expect(parseAmountSum("Rs. 12,34,567/- + 1,00,000 + nil")).toBe(1_334_567);
    expect(parseAmountSum("nil")).toBe(0);
  });

  it("refuses anything that is not a plain amount", () => {
    for (const text of [
      "",
      "12,34,567 +",
      "12 lakh",
      "1,2345",
      "-500",
      "5+x",
      "99,99,99,99,99,999",
    ]) {
      expect(parseAmountSum(text)).toBeNull();
    }
  });
});

describe("deskState", () => {
  const filled = {
    assetsRupees: 0,
    liabilitiesRupees: 0,
    education: "B.A.",
    criminalCasesStatus: "none_declared",
    reviewStatus: "unreviewed",
  } as const;

  it("asks for the second check only once every part is filled in", () => {
    expect(deskState(filled)).toBe("check");
    expect(deskState({ ...filled, reviewStatus: "verified" })).toBe("done");
    expect(deskState({ ...filled, assetsRupees: null })).toBe("fill");
    expect(deskState({ ...filled, liabilitiesRupees: null })).toBe("fill");
    expect(deskState({ ...filled, education: null })).toBe("fill");
    expect(deskState({ ...filled, criminalCasesStatus: "unread" })).toBe("fill");
  });
});

describe("DeskEntry", () => {
  const entry = {
    assets: { rupees: 100, page: 18 },
    liabilities: null,
    education: { text: "B.A.", page: 19 },
    criminalCases: {
      status: "declared",
      cases: [{ status: "pending", page: 3, description: "x" }],
    },
  };
  const accepts = Schema.is(DeskEntry);

  it("accepts a partly filled entry", () => {
    expect(accepts(entry)).toBe(true);
  });

  it("refuses a figure without a page, an empty text and declared cases without a case", () => {
    expect(accepts({ ...entry, assets: { rupees: 100 } })).toBe(false);
    expect(accepts({ ...entry, assets: { rupees: 1.5, page: 1 } })).toBe(false);
    expect(accepts({ ...entry, education: { text: "  ", page: 1 } })).toBe(false);
    expect(accepts({ ...entry, criminalCases: { status: "declared", cases: [] } })).toBe(false);
    expect(accepts({ ...entry, criminalCases: { status: "none_declared" } })).toBe(false);
  });
});

describe("desk access", () => {
  it("needs the exact key", () => {
    expect(sameKey("abc", "abc")).toBe(true);
    expect(sameKey("abd", "abc")).toBe(false);
    expect(sameKey(undefined, "abc")).toBe(false);
  });

  it("takes changes only from its own page", () => {
    expect(sameOrigin({ origin: "http://127.0.0.1:4300", host: "127.0.0.1:4300" })).toBe(true);
    expect(sameOrigin({ origin: "http://127.0.0.1:5173", host: "127.0.0.1:4300" })).toBe(false);
    expect(sameOrigin({ origin: "null", host: "127.0.0.1:4300" })).toBe(false);
    expect(sameOrigin({ host: "127.0.0.1:4300" })).toBe(false);
  });

  it("listens on this machine only unless told otherwise", () => {
    expect(parseDeskArgs([])).toEqual({ host: "127.0.0.1", port: 4300 });
    expect(parseDeskArgs(["--port", "4400"])).toEqual({ host: "127.0.0.1", port: 4400 });
    expect(() => parseDeskArgs(["--port", "x"])).toThrow(/port number/);
    expect(() => parseDeskArgs(["--open"])).toThrow(/unknown option --open/);
  });
});
