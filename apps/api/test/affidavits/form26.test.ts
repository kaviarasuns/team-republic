import { describe, expect, it } from "vitest";
import {
  readAffidavitPdf,
  readAmountCell,
  readCount,
  readForm26,
  SCANNER_OCR_PROBLEM,
} from "../../src/affidavits/form26.ts";

// Synthetic Form 26 text in the layout `pdftotext -layout` prints. Every
// figure and answer is made up; no real affidavit is used.
const filler = "This line stands in for the rest of the printed form text on this page. ".repeat(4);

const coverPage = `
                                FORM 26
                          (See rule 4A)
  Affidavit to be furnished by a candidate
  ${filler}
`;

const casesPage = (pending: string, convicted: string) => `
  (5) Pending criminal cases
      (i) I declare that there is no pending criminal case against me.
  (6) Cases of conviction
      (i) I declare that I have not been convicted for any criminal offence.
  ${filler}
  PART B
  5.   Total number of pending criminal cases                        ${pending}
  6.   Total number of cases in which convicted                      ${convicted}
`;

const movablePage = (grossTotal: string) => `
  (A) Details of movable assets
  ${filler}
  (ix)  Gross Total value             ${grossTotal}
`;

const immovablePage = (marketTotal: string) => `
  (B) Details of Immovable assets
  ${filler}
  (vi) Total of current market value of (i) to (v) above     ${marketTotal}
`;

const liabilitiesPage = (grandTotal: string) => `
  (8) Details of liabilities / dues to public financial institutions and government
  ${filler}
  (viii) Grand total of all liabilities                       ${grandTotal}
`;

const educationPage = (answer: string) => `
  ${filler}
  (10) My educational qualification is as under:
       ${answer}

  (11) Something else
`;

const digitalForm = (overrides: Partial<Record<string, string>> = {}) => [
  coverPage,
  overrides.cases ?? casesPage("NIL", "NIL"),
  overrides.movable ?? movablePage("1,25,000       40,500        Nil       Nil"),
  overrides.immovable ?? immovablePage("10,00,000      Nil           Nil"),
  overrides.liabilities ?? liabilitiesPage("2,50,000       Nil"),
  overrides.education ?? educationPage("B.A. (History), Test University, 1999"),
];

describe("readAmountCell", () => {
  it("reads Indian and Western digit grouping", () => {
    expect(readAmountCell("1,25,00,000")).toEqual({ kind: "amount", rupees: 12_500_000 });
    expect(readAmountCell("12,500,000")).toEqual({ kind: "amount", rupees: 12_500_000 });
    expect(readAmountCell("Rs. 40,500/-")).toEqual({ kind: "amount", rupees: 40_500 });
    expect(readAmountCell("₹1500.50")).toEqual({ kind: "amount", rupees: 1501 });
  });

  it("reads nil words as nil", () => {
    for (const word of ["Nil", "NIL.", "None", "-", "N.A.", "Not Applicable", "No assets"]) {
      expect(readAmountCell(word)).toEqual({ kind: "nil" });
    }
  });

  it("rejects malformed amounts instead of guessing", () => {
    // Scanner OCR turns "/-" into "1-" and misplaces commas.
    expect(readAmountCell("Rs.1,57,52,6071-")).toBeNull();
    expect(readAmountCell("1,2,3")).toBeNull();
    expect(readAmountCell("about 5 lakh")).toBeNull();
    expect(readAmountCell("")).toBeNull();
  });
});

describe("readCount", () => {
  it("reads a number, a number in words and nil words", () => {
    expect(readCount("  2 (two)")).toBe(2);
    expect(readCount(": 0")).toBe(0);
    expect(readCount("NIL")).toBe(0);
    expect(readCount("Not Applicable")).toBe(0);
  });

  it("returns null for anything else", () => {
    expect(readCount("see annexure")).toBeNull();
    expect(readCount("")).toBeNull();
  });
});

describe("readForm26", () => {
  it("reads all four fields from a typed affidavit, with page numbers", () => {
    const reading = readForm26(digitalForm());
    expect(reading.textLayer).toBe("form26");
    expect(reading.pageCount).toBe(6);
    expect(reading.assets).toEqual({ rupees: 125_000 + 40_500 + 1_000_000, page: 3 });
    expect(reading.liabilities).toEqual({ rupees: 250_000, page: 5 });
    expect(reading.education).toEqual({
      text: "B.A. (History), Test University, 1999",
      page: 6,
    });
    expect(reading.criminalCases).toEqual({ status: "none_declared", page: 2 });
    expect(reading.problems).toEqual([]);
  });

  it("reads nothing from a scanned PDF and says why", () => {
    const reading = readForm26(["", "  \n ", ""]);
    expect(reading.textLayer).toBe("none");
    expect(reading.assets).toBeNull();
    expect(reading.liabilities).toBeNull();
    expect(reading.education).toBeNull();
    expect(reading.criminalCases).toEqual({ status: "unread" });
    expect(reading.problems).toEqual(["no text layer: scanned pages"]);
  });

  it("treats OCR noise without the form's phrases as unreadable", () => {
    const noise = "ffiME D=U HBIffiNffi xiTNfLe lqmK R,s.2O TWENTY RUPEES INDIA ".repeat(10);
    const reading = readForm26([noise, noise]);
    expect(reading.textLayer).toBe("unreadable");
    expect(reading.assets).toBeNull();
    expect(reading.problems[0]).toMatch(/not readable Form 26 text/);
  });

  it("leaves assets null when one cell is unreadable", () => {
    const reading = readForm26(
      digitalForm({ movable: movablePage("Rs.1,57,52,6071-      Rs.42,79,1681-     Not") }),
    );
    expect(reading.assets).toBeNull();
    expect(reading.problems).toContainEqual(expect.stringMatching(/^assets \(movable\): page 3/));
    // The other fields are still read.
    expect(reading.liabilities).toEqual({ rupees: 250_000, page: 5 });
  });

  it("leaves a total null when the figures wrap onto the next line", () => {
    const reading = readForm26(
      digitalForm({ liabilities: liabilitiesPage("2,50,000") + "\n      1,00,000     Nil\n" }),
    );
    expect(reading.liabilities).toBeNull();
    expect(reading.problems).toContainEqual(
      "liabilities: page 5: figures continue on the next line",
    );
  });

  it("accepts a total repeated with the same figure and rejects different ones", () => {
    const same = readForm26([...digitalForm(), liabilitiesPage("2,50,000      Nil")]);
    expect(same.liabilities).toEqual({ rupees: 250_000, page: 5 });

    const different = readForm26([...digitalForm(), liabilitiesPage("3,00,000")]);
    expect(different.liabilities).toBeNull();
    expect(different.problems).toContainEqual("liabilities: different totals on pages 5, 7");
  });

  it("rejects a total with more cells than there are holders", () => {
    const reading = readForm26(
      digitalForm({ liabilities: liabilitiesPage("1  2  3  4  5  6  7") }),
    );
    expect(reading.liabilities).toBeNull();
    expect(reading.problems).toContainEqual("liabilities: page 5: 7 cells, more than the holders");
  });

  it("does not read declared cases: they are entered by hand as written", () => {
    const reading = readForm26(digitalForm({ cases: casesPage("2 (two)", "NIL") }));
    expect(reading.criminalCases).toEqual({ status: "unread" });
    expect(reading.problems).toContainEqual(
      "criminal cases: cases declared; the case table must be entered by hand",
    );
  });

  it("does not read the case counts when they are missing or unclear", () => {
    const missing = readForm26(digitalForm({ cases: coverPage }));
    expect(missing.criminalCases).toEqual({ status: "unread" });
    expect(missing.problems).toContainEqual(
      "criminal cases: Part B count lines found 0 and 0 times",
    );

    const unclear = readForm26(digitalForm({ cases: casesPage("see annexure", "NIL") }));
    expect(unclear.criminalCases).toEqual({ status: "unread" });
    expect(unclear.problems).toContainEqual("criminal cases: Part B counts unreadable");
  });

  it("leaves education null when it is printed as a table", () => {
    const reading = readForm26(
      digitalForm({ education: educationPage("B.A.        Test College        1999") }),
    );
    expect(reading.education).toBeNull();
    expect(reading.problems).toContainEqual("education: printed as a table (page 6); read by hand");
  });

  it("leaves education null when nothing follows the heading", () => {
    const reading = readForm26(digitalForm({ education: educationPage("") }));
    expect(reading.education).toBeNull();
    expect(reading.problems).toContainEqual(
      "education: nothing printed after the heading (page 6)",
    );
  });

  it("leaves education null when it holds a long number", () => {
    const reading = readForm26(
      digitalForm({ education: educationPage("SSLC, register number 1234567890") }),
    );
    expect(reading.education).toBeNull();
    expect(reading.problems).toContainEqual("education: contains a long number (page 6)");
  });
});

describe("readAffidavitPdf", () => {
  it("reads a typed PDF", () => {
    const reading = readAffidavitPdf(digitalForm(), 0);
    expect(reading.pdfKind).toBe("digital");
    expect(reading.liabilities).toEqual({ rupees: 250_000, page: 5 });
  });

  it("reads nothing from a scan's OCR layer, even when it looks well formed", () => {
    const reading = readAffidavitPdf(digitalForm(), 6);
    expect(reading.pdfKind).toBe("scanned_with_text");
    expect(reading.textLayer).toBe("form26");
    expect(reading.assets).toBeNull();
    expect(reading.liabilities).toBeNull();
    expect(reading.education).toBeNull();
    expect(reading.criminalCases).toEqual({ status: "unread" });
    expect(reading.problems).toEqual([SCANNER_OCR_PROBLEM]);
  });

  it("reports a scan with no text as scanned", () => {
    const reading = readAffidavitPdf(["", ""], 2);
    expect(reading.pdfKind).toBe("scanned");
    expect(reading.problems).toEqual(["no text layer: scanned pages"]);
  });
});
