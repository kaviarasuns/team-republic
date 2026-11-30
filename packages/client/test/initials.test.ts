import { describe, expect, it } from "vitest";
import { initials } from "../src/i18n.ts";

// Synthetic names in the shapes the ECI files print.
describe("initials", () => {
  it("takes the first letter of the first two words", () => {
    expect(initials({ en: "Velmani. K", ta: null }, "en")).toBe("VK");
    expect(initials({ en: "a.b. kumaran", ta: null }, "en")).toBe("AB");
    expect(initials({ en: "Selvi", ta: null }, "en")).toBe("S");
  });

  it("keeps a Tamil letter with its vowel sign", () => {
    expect(initials({ en: "Kavitha R", ta: "கா. ரவி" }, "ta")).toBe("கார");
  });

  it("falls back to the other language, and to nothing", () => {
    expect(initials({ en: "Velmani K", ta: null }, "ta")).toBe("VK");
    expect(initials({ en: null, ta: null }, "en")).toBe("");
  });
});
