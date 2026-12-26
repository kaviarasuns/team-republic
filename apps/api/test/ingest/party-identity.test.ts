import { describe, expect, it } from "vitest";
import {
  abbreviationKey,
  checkSameParty,
  isMisspelt,
  nameKey,
  otherAbbreviations,
  storedAbbreviation,
} from "../../src/ingest/party-identity.ts";

describe("party keys", () => {
  it("keeps abbreviation and name keys apart", () => {
    expect(abbreviationKey("DMK", "Dravida Munnetra Kazhagam")).toBe("abbr:DMK");
    expect(nameKey("  Unlisted  People’s Party ")).toBe("name:unlisted people's party");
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
    expect(storedAbbreviation("AIADMK", name)).toBe("ADMK");
    expect(abbreviationKey("CPM", "Communist Party of India (Marxist)")).toBe("abbr:CPI(M)");
    expect(storedAbbreviation("DMK", "Dravida Munnetra Kazhagam")).toBe("DMK");
  });

  it("splits an abbreviation ECI gave to two parties", () => {
    const older = abbreviationKey("MMKA", "Makkal Manadu Katchi");
    const newer = abbreviationKey("MMKA", "Tamizhaga Murpokku Makkal Katchi");
    expect(newer).toBe("abbr:MMKA");
    expect(older).not.toBe(newer);
    expect(storedAbbreviation("MMKA", "Makkal Manadu Katchi")).toBe("MMKA");
    expect(abbreviationKey("IJP", "Indian Justice Party")).not.toBe(
      abbreviationKey("IJP", "ALL INDIA JUSTICE PARTY"),
    );
  });
});

describe("party keys in the 1967 to 2001 reports", () => {
  it("joins an old abbreviation to the later one only under the same full name", () => {
    const name = "ALL INDIA ANNA DRAVIDA MUNNETRA KAZHAGAM";
    expect(abbreviationKey("ADK", name)).toBe("abbr:ADMK");
    expect(storedAbbreviation("ADK", name)).toBe("ADMK");
    expect(abbreviationKey("ADK", "Anna Dravidar Kazhagam")).toBe("abbr:ADK");
    expect(abbreviationKey("FBL", "FARWARD BLOCK")).toBe("abbr:AIFB");
  });

  it("keeps the 1989 factions apart", () => {
    const keys = [
      abbreviationKey("ADK", "ALL INDIA ANNA DRAVIDA MUNNETRA KAZHAGAM"),
      abbreviationKey("ADK(JL)", "ALL INDIA ANNA DRAVIDA MUNNETRA KAZHAGAM(JAYALALITA GROUP)"),
      abbreviationKey("ADK(JR)", "ALL INDIA ANNA DRAVIDA MUNNETRA KAZHAGAM(JANAKI RAMACHANDRAN)"),
    ];
    expect(new Set(keys).size).toBe(3);
  });

  it("does not join an unnamed party to a named one", () => {
    expect(abbreviationKey("APMK", null)).not.toBe(
      abbreviationKey("APMK", "Ambedkar Puratchikara Makkal Katchi"),
    );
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
    expect(() => checkSameParty("abbr:X", "Anything", null)).not.toThrow();
    expect(() =>
      checkSameParty("abbr:VCK", "Viduthalai Chiruthaigal Katch", "Viduthalai Chiruthaigal Katchi"),
    ).not.toThrow();
    expect(() =>
      checkSameParty("abbr:BJP", "BHARTIYA JANTA PARTY", "BHARATIYA JANTA PARTY"),
    ).not.toThrow();
  });

  it("rejects a different party under the same key", () => {
    expect(() => checkSameParty("abbr:ZZZ", "Old Party", "New Party")).toThrow(
      /REUSED_ABBREVIATIONS/,
    );
  });
});

describe("party keys in the 1967 to 2004 Lok Sabha reports", () => {
  it.each([
    ["DMK", "DRAVIDA MUNNETRA KAZHAGAMQ", "DMK", "Dravida Munnetra Kazhagam"],
    ["CPM", "CUMMUNIST PARTY OF INDIA (MARXIST)", "CPM", "Communist Party of India (Marxist)"],
    ["SSP", "SANGHATA SOCIALIST PARTY", "SSP", "SAMYUKTA SOCIALIST PARTY"],
    ["TMM", "THARASU MAKKAL MANDARAM", "THMM", "Tharasu Makkal Mandram"],
    ["JNP (JP)", "JANATA PARY (JP)", "JNP(JP)", "JANATA PARTY (JP)"],
    ["TMK", "Thayaga Marumalrchi Kazhagam", "TMK", "THAYAKA MARUMALARCHI KAZHAGAM"],
    ["NCO", "INDIAN NATIONAL CONGRESS (ORG)", "NCO", "INDIAN NATIONAL CONGRESS (ORGANISATION)"],
  ])("reads %s %s as one party with %s %s", (abbreviation, name, later, laterName) => {
    const key = abbreviationKey(abbreviation, name);
    expect(key).toBe(abbreviationKey(later, laterName));
    expect(() => checkSameParty(key, name, laterName)).not.toThrow();
  });

  it("keeps apart parties the reports do not show to be one", () => {
    expect(abbreviationKey("KDC", "KAMARAJ DESIYA CONGRESS")).not.toBe(
      abbreviationKey("KDC", "Kamarajar Deseeya Congress"),
    );
    expect(abbreviationKey("JNP(S)", "JANTA PARTY (SECULAR)")).not.toBe(
      abbreviationKey("JNP(SR)", "JANATA PARTY (SECULAR) RAJ NARAIN"),
    );
    expect(abbreviationKey("THMM", null)).not.toBe(
      abbreviationKey("THMM", "Tharasu Makkal Mandram"),
    );
  });

  it("knows which of two spellings is the misprint", () => {
    expect(isMisspelt("JANATA PARY (JP)")).toBe(true);
    expect(isMisspelt("JANATA PARTY (JP)")).toBe(false);
    expect(isMisspelt(null)).toBe(false);
  });

  it("lists the other abbreviations of a party, but not of one that shares its abbreviation", () => {
    expect(otherAbbreviations("abbr:ADMK")).toEqual(["AIADMK", "ADK"]);
    expect(otherAbbreviations("abbr:THMM")).toEqual(["TMM"]);
    expect(otherAbbreviations("abbr:THMM/name-not-printed")).toEqual([]);
  });
});
