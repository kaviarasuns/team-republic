import { describe, expect, it } from "vitest";
import {
  latestAffidavit,
  parseProfilePage,
  parseUploadedOn,
} from "../../src/affidavits/eci-profile.ts";
import { parseImportArgs } from "../../src/affidavits/import-eci.ts";
import {
  classifyPdf,
  looksLikePdf,
  pagesWithPageImage,
  trimPdfPadding,
} from "../../src/affidavits/pdf-text.ts";
import { parseReviewArgs } from "../../src/affidavits/review-cli.ts";
import { isAnotherPersonsForm } from "../../src/affidavits/wrong-forms.ts";
import { ECI_AFFIDAVIT_ELECTIONS } from "../../src/photos/import-eci.ts";

const affidavitBlock = (id: string, label: string, token: string, uploaded: string) => `
  <div class="info info-wrap">
    <input type="hidden" value="${token}" id="pdfUrl${id}" name="pdfUrl">
    <div class="d-flex"><h4>${label} </h4>
      <button type="button" class="btn download-btn" data-affidavit-id="${id}">Download</button>
    </div>
    <div class="items"><span><strong>Affidavit Uploaded On: </strong></span> <span>${uploaded} </span></div>
  </div>`;

const counterBlock = (id: string) => `
  <div class="info info-wrap"><h4>Counter Affidavit </h4>
    <input type="hidden" value="eyJjb3VudGVyIjoidGVzdCJ9eyJjb3VudGVyIjoidGVzdCJ9" id="pdfUrl" name="pdfUrl">
    <a href="https://example.test/counter.pdf"><button data-counter-id="${id}">Download</button></a>
  </div>`;

const TOKEN_A = "eyJpdiI6InRlc3QtYSIsInZhbHVlIjoidGVzdCJ9";
const TOKEN_B = "eyJpdiI6InRlc3QtYiIsInZhbHVlIjoidGVzdCJ9";

describe("isAnotherPersonsForm", () => {
  it("knows the files the portal serves for the wrong candidate, and no others", () => {
    expect(
      isAnotherPersonsForm("f3e248ce19b17c03ca6d687a32cf436174302eaefc72f6c2671b4e5002780c8d", "1"),
    ).toBe(true);
    expect(isAnotherPersonsForm("0".repeat(64), "17477")).toBe(false);
  });

  it("refuses a file served for two candidates only for the one it does not belong to", () => {
    const shared = "c66d5f158ad7290b79d48b67b2990616efb354a49699577b8541bb22747dc426";
    expect(isAnotherPersonsForm(shared, "17477")).toBe(true);
    expect(isAnotherPersonsForm(shared, "15616")).toBe(false);
    expect(isAnotherPersonsForm(shared, null)).toBe(false);
  });
});

describe("parseUploadedOn", () => {
  it("reads the portal's date as an IST timestamp", () => {
    expect(parseUploadedOn("4th April, 2026 20:32:52")).toBe("2026-04-04T20:32:52+05:30");
    expect(parseUploadedOn("21st March 2021 09:05:00")).toBe("2021-03-21T09:05:00+05:30");
  });

  it("returns null for anything else", () => {
    expect(parseUploadedOn("yesterday")).toBeNull();
    expect(parseUploadedOn("4th Smarch, 2026 20:32:52")).toBeNull();
  });
});

describe("parseProfilePage", () => {
  it("reads each affidavit and counts counter affidavits without reading them", () => {
    const page = parseProfilePage(
      affidavitBlock("101", "Affidavit 1", TOKEN_A, "1st April, 2026 10:00:00") +
        affidavitBlock("205", "Affidavit 2", TOKEN_B, "3rd April, 2026 09:00:00") +
        counterBlock("7") +
        counterBlock("7"),
    );
    expect(page.affidavits).toEqual([
      {
        affidavitId: "101",
        label: "Affidavit 1",
        pdfUrl: `https://affidavit.eci.gov.in/affidavit-pdf-download/${TOKEN_A}`,
        uploadedAt: "2026-04-01T10:00:00+05:30",
      },
      {
        affidavitId: "205",
        label: "Affidavit 2",
        pdfUrl: `https://affidavit.eci.gov.in/affidavit-pdf-download/${TOKEN_B}`,
        uploadedAt: "2026-04-03T09:00:00+05:30",
      },
    ]);
    expect(page.counterAffidavits).toBe(1);
  });

  it("skips a block whose token is not a portal token", () => {
    const page = parseProfilePage(
      affidavitBlock("101", "Affidavit", "javascript:alert(1)", "1st April, 2026 10:00:00"),
    );
    expect(page.affidavits).toEqual([]);
  });

  it("returns nothing for a page with no affidavit", () => {
    expect(parseProfilePage("<html><body>No affidavit</body></html>")).toEqual({
      affidavits: [],
      counterAffidavits: 0,
    });
  });
});

describe("latestAffidavit", () => {
  const entry = (affidavitId: string, uploadedAt: string | null) => ({
    affidavitId,
    label: "Affidavit",
    pdfUrl: `https://example.test/${affidavitId}`,
    uploadedAt,
  });

  it("picks the latest upload, then the highest portal id", () => {
    expect(
      latestAffidavit([
        entry("300", "2026-04-01T10:00:00+05:30"),
        entry("200", "2026-04-03T10:00:00+05:30"),
      ])?.affidavitId,
    ).toBe("200");
    expect(
      latestAffidavit([
        entry("99", "2026-04-01T10:00:00+05:30"),
        entry("100", "2026-04-01T10:00:00+05:30"),
      ])?.affidavitId,
    ).toBe("100");
    expect(latestAffidavit([])).toBeNull();
  });
});

describe("PDF helpers", () => {
  const bytes = (text: string) => new TextEncoder().encode(text);

  it("trims NUL padding after the last %%EOF and nothing else", () => {
    const body = "%PDF-1.4\nbody\n%%EOF";
    expect(new TextDecoder().decode(trimPdfPadding(bytes(`${body}\n\0\0\0`)))).toBe(body);
    const trailing = `${body}\ngarbage`;
    expect(new TextDecoder().decode(trimPdfPadding(bytes(trailing)))).toBe(trailing);
    expect(trimPdfPadding(bytes("no marker")).byteLength).toBe(9);
  });

  it("recognises a PDF by its header", () => {
    expect(looksLikePdf(bytes("%PDF-1.7 ..."))).toBe(true);
    expect(looksLikePdf(bytes("<!DOCTYPE html>"))).toBe(false);
  });

  it("finds pages mostly covered by images, even when cut into strips", () => {
    const strip = (page: number) =>
      `   ${page}     0 image    1654    52  rgb     3   8  jpeg   no        17  0   200   200 2446B 0.9%`;
    const list = [
      "page   num  type   width height color comp bpc  enc interp  object ID x-ppi y-ppi size ratio",
      "--------------------------------------------------------------------------------------------",
      "   1     0 image    1224  1584  rgb     3   8  jpeg   no       193  0   144   144  309K 5.4%",
      "   1     1 smask    1224  1584  gray    1   8  image  no       194  0   144   144   10K 1.0%",
      "   2     2 image     300   400  rgb     3   8  jpeg   no       195  0   300   300    9K 3.0%",
      "   3     3 image     596   842  rgb     3   8  jpeg   no        34  0    72    72   63K 4.3%",
      ...Array.from({ length: 44 }, () => strip(4)),
      ...Array.from({ length: 5 }, () => strip(5)),
    ].join("\n");
    expect([...pagesWithPageImage(list)].sort()).toEqual([1, 3, 4]);
    expect(pagesWithPageImage("").size).toBe(0);
  });

  it("classifies a PDF as digital, scanned with OCR text, or scanned", () => {
    expect(classifyPdf({ pageCount: 20, textPages: 20, scannedPages: 1 })).toBe("digital");
    expect(classifyPdf({ pageCount: 20, textPages: 18, scannedPages: 20 })).toBe(
      "scanned_with_text",
    );
    expect(classifyPdf({ pageCount: 20, textPages: 0, scannedPages: 20 })).toBe("scanned");
  });
});

describe("parseImportArgs", () => {
  it("defaults to every election and no limits", () => {
    const { elections, options } = parseImportArgs([]);
    expect(elections).toEqual(ECI_AFFIDAVIT_ELECTIONS);
    expect(options).toEqual({
      refresh: false,
      reparse: false,
      limit: null,
      sample: null,
      winners: false,
      candidacyIds: [],
    });
  });

  it("reads elections, flags and candidacy ids", () => {
    const id = "00000000-0000-4000-8000-000000000001";
    const { elections, options } = parseImportArgs([
      "tn-ae-2026",
      "--sample",
      "50",
      "--limit",
      "10",
      "--candidacy",
      id,
      "--winners",
      "--reparse",
    ]);
    expect(elections.map((election) => election.electionId)).toEqual(["tn-ae-2026"]);
    expect(options).toEqual({
      refresh: false,
      reparse: true,
      limit: 10,
      sample: 50,
      winners: true,
      candidacyIds: [id],
    });
  });

  it("rejects bad values", () => {
    expect(() => parseImportArgs(["tn-ae-1900"])).toThrow(/Unknown election/);
    expect(() => parseImportArgs(["--limit", "0"])).toThrow(/positive whole number/);
    expect(() => parseImportArgs(["--sample"])).toThrow(/needs a value/);
    expect(() => parseImportArgs(["--candidacy", "not-a-uuid"])).toThrow(/candidacy uuid/);
    expect(() => parseImportArgs(["--refesh"])).toThrow(/unknown option --refesh/);
  });
});

describe("parseReviewArgs", () => {
  const id = "00000000-0000-4000-8000-000000000002";

  it("reads queue, show and verify", () => {
    expect(parseReviewArgs(["queue"])).toEqual({ kind: "queue", electionId: null });
    expect(parseReviewArgs(["queue", "tn-ae-2026"])).toEqual({
      kind: "queue",
      electionId: "tn-ae-2026",
    });
    expect(parseReviewArgs(["show", id])).toEqual({ kind: "show", candidacyId: id });
    expect(parseReviewArgs(["verify", id])).toEqual({ kind: "verify", candidacyId: id });
  });

  it("reads figures with their pages", () => {
    expect(
      parseReviewArgs([
        "set",
        id,
        "--assets",
        "12,34,567",
        "--assets-page",
        "9",
        "--education",
        "  B.Sc.   Physics ",
        "--education-page",
        "14",
        "--no-cases",
        "--cases-page",
        "16",
      ]),
    ).toEqual({
      kind: "set",
      candidacyId: id,
      assets: { rupees: 1_234_567, page: 9 },
      education: { text: "B.Sc. Physics", page: 14 },
      noCasesPage: 16,
    });
  });

  it("stores a case description exactly as given, with whitespace tidied", () => {
    expect(
      parseReviewArgs([
        "add-case",
        id,
        "--status",
        "pending",
        "--page",
        "5",
        "--description",
        "Crime No. 1/2020,  Test Police Station, IPC 143",
      ]),
    ).toEqual({
      kind: "add-case",
      candidacyId: id,
      status: "pending",
      page: 5,
      description: "Crime No. 1/2020, Test Police Station, IPC 143",
    });
  });

  it("refuses a figure without a page, and other mistakes", () => {
    expect(() => parseReviewArgs(["set", id, "--assets", "100"])).toThrow(/page number/);
    expect(() =>
      parseReviewArgs(["set", id, "--assets", "1.5 crore", "--assets-page", "2"]),
    ).toThrow(/whole rupees/);
    expect(() => parseReviewArgs(["set", id])).toThrow(/at least one/);
    expect(() => parseReviewArgs(["show", "nope"])).toThrow(/candidacy uuid/);
    expect(() =>
      parseReviewArgs([
        "add-case",
        id,
        "--status",
        "acquitted",
        "--page",
        "1",
        "--description",
        "x",
      ]),
    ).toThrow(/pending or convicted/);
    expect(() => parseReviewArgs(["add-case", id, "--status", "pending", "--page", "1"])).toThrow(
      /description is required/,
    );
    expect(() => parseReviewArgs(["delete", id])).toThrow(/unknown command/);
    expect(() => parseReviewArgs(["verify", id, "--bogus"])).toThrow(/unknown option --bogus/);
    expect(() => parseReviewArgs(["queue", "--bogus"])).toThrow(/no options/);
    expect(() =>
      parseReviewArgs(["set", id, "--assets", "5", "--assets-page", "2", "--asset-page", "3"]),
    ).toThrow(/unknown option --asset-page/);
  });
});
