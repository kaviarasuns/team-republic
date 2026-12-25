import { describe, expect, it } from "vitest";
import { figuresFitSideBySide } from "../src/figures-fit.ts";

const crore = "₹2,22,22,222";
const largestDeclared = "₹99,99,99,99,999";
const largestImportable = "₹10,00,00,00,00,000";

describe("figuresFitSideBySide", () => {
  it.each([
    ["a common phone", 360, 1, crore, true],
    ["a common phone, thousands of crores", 360, 1, largestDeclared, true],
    ["a common phone, slightly larger text", 360, 1.15, largestDeclared, false],
    ["a common phone, the largest amount the importer accepts", 360, 1, largestImportable, false],
    ["a wide phone, the largest amount the importer accepts", 412, 1, largestImportable, true],
    ["a wide phone, large text", 412, 1.3, crore, true],
    ["a narrow phone", 320, 1, crore, false],
  ])("%s", (_, windowWidth, fontScale, longestAmount, fits) => {
    expect(figuresFitSideBySide({ windowWidth, fontScale, longestAmount })).toBe(fits);
  });
});
