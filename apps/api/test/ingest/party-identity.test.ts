import { describe, expect, it } from "vitest";
import {
  abbreviationKey,
  checkSameParty,
  nameKey,
  storedAbbreviation,
} from "../../src/ingest/party-identity.ts";

describe("party keys", () => {
  it("keeps abbreviation and name keys apart", () => {
    expect(abbreviationKey("DMK", "Dravida Munnetra Kazhagam")).toBe("abbr:DMK");
    expect(nameKey("  Unlisted  People’s Party ")).toBe("name:unlisted people's party");
    // A printed abbreviation that looks like a name key still gets the abbr: prefix.
    expect(abbreviationKey("name:x", "X Party")).toBe("abbr:NAME:X");
  });

  it("joins case variants of one abbreviation", () => {
    expect(abbreviationKey("MKat", "Makkal Aatchi Katchi")).toBe(
      abbreviationKey("MKAT", "Makkal Aatchi Katchi"),
    );
  });

  it("stores a renamed abbreviation under its later form", () => {
    const name = "All India Anna Dravida Munnetra Kazhagam";
    expect(abbreviationKey("AIADMK", name)).toBe(abbreviationKey("ADMK", name));
    expect(storedAbbreviation("AIADMK")).toBe("ADMK");
    expect(abbreviationKey("CPM", "Communist Party of India (Marxist)")).toBe("abbr:CPI(M)");
    expect(storedAbbreviation("DMK")).toBe("DMK");
  });

  it("splits an abbreviation ECI gave to two parties", () => {
    const older = abbreviationKey("MMKA", "Makkal Manadu Katchi");
    const newer = abbreviationKey("MMKA", "Tamizhaga Murpokku Makkal Katchi");
    expect(newer).toBe("abbr:MMKA");
    expect(older).not.toBe(newer);
    expect(storedAbbreviation("MMKA")).toBe("MMKA");
  });
});

describe("checkSameParty", () => {
  it("accepts case, punctuation and known spelling differences", () => {
    expect(() =>
      checkSameParty(
        "abbr:CPI(M)",
        "Communist Party of India (Marxist)",
        "Communist Party Of India (marxist)",
      ),
    ).not.toThrow();
    expect(() =>
      checkSameParty(
        "abbr:AIJMK",
        "Akhila India Jananayaka Makkal Katchi (Dr. Issac)",
        "Akhila India Jananayaka Makkal Katchi (Dr. Isaac)",
      ),
    ).not.toThrow();
    expect(() => checkSameParty("abbr:X", null, "Anything")).not.toThrow();
  });

  it("rejects a different party under the same key", () => {
    expect(() => checkSameParty("abbr:ZZZ", "Old Party", "New Party")).toThrow(
      /REUSED_ABBREVIATIONS/,
    );
  });
});
