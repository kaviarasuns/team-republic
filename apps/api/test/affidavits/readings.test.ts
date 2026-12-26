import { describe, expect, it } from "@effect/vitest";
import { Effect } from "effect";
import {
  parseReadingsArgs,
  refuseSharedForms,
  refuseSharedIds,
} from "../../src/affidavits/load-readings.ts";
import { agreeReadings, type Reading, textSimilarity } from "../../src/affidavits/readings.ts";

const reading: Reading = {
  affidavitId: "1",
  assets: { movable: [100_000, 50_000], immovable: [900_000, 0], page: 18 },
  liabilities: { loans: [25_000, 0], page: 18 },
  education: { text: "B.A. (History), Example College, 1999", page: 19 },
  caseCounts: { pending: 1, convicted: 0, page: 17 },
  cases: [
    {
      status: "pending",
      page: 3,
      reference: "FIR 12/2020, Example police station",
      sections: "IPC 143, 188",
    },
  ],
};
const ALL_OPEN = ["assets", "liabilities", "education", "criminalCases"];

describe("agreeReadings", () => {
  it("saves what two readings agree on, adding the amounts itself", () => {
    const split = { ...reading, assets: { movable: [150_000], immovable: [900_000], page: 18 } };
    expect(agreeReadings([reading, split])).toEqual({
      entry: {
        assets: { rupees: 1_050_000, page: 18 },
        liabilities: { rupees: 25_000, page: 18 },
        education: { text: "B.A. (History), Example College, 1999", page: 19 },
        criminalCases: {
          status: "declared",
          cases: [
            {
              status: "pending",
              page: 3,
              description: "FIR 12/2020, Example police station; IPC 143, 188",
            },
          ],
        },
      },
      open: [],
    });
  });

  it("saves nothing from a single reading", () => {
    expect(agreeReadings([reading]).open).toEqual(ALL_OPEN);
  });

  it("leaves a figure unread when the readings differ, until a third settles it", () => {
    const other: Reading = {
      ...reading,
      liabilities: { loans: [26_000], page: 18 },
      education: { text: "B.A. (History), Example College, 1998", page: 19 },
    };
    expect(agreeReadings([reading, other]).open).toEqual(["liabilities", "education"]);
    const settled = agreeReadings([reading, other, other]);
    expect(settled.open).toEqual([]);
    expect(settled.entry.liabilities?.rupees).toBe(26_000);
  });

  it("never turns an unread part into a zero", () => {
    const blank: Reading = {
      ...reading,
      assets: { movable: [100_000], immovable: [], page: 18 },
      liabilities: null,
      education: null,
      caseCounts: null,
      cases: [],
    };
    expect(agreeReadings([blank, blank])).toEqual({
      entry: {
        assets: null,
        liabilities: null,
        education: null,
        criminalCases: { status: "unread" },
      },
      open: ALL_OPEN,
    });
  });

  it("does not call an all-nil summary zero wealth, but keeps a nil loan beside real assets", () => {
    const noLoans: Reading = { ...reading, liabilities: { loans: [0, 0], page: 18 } };
    expect(agreeReadings([noLoans, noLoans]).entry.liabilities?.rupees).toBe(0);
    const allNil: Reading = {
      ...noLoans,
      assets: { movable: [0, 0], immovable: [0, 0], page: 18 },
    };
    expect(agreeReadings([allNil, allNil]).open).toEqual(["assets", "liabilities"]);
  });

  it("says none declared only when both readings saw a zero count and list no case", () => {
    const none: Reading = {
      ...reading,
      caseCounts: { pending: 0, convicted: 0, page: 17 },
      cases: [],
    };
    expect(agreeReadings([none, none]).entry.criminalCases).toEqual({
      status: "none_declared",
      page: 17,
    });
    expect(agreeReadings([none, reading]).entry.criminalCases).toEqual({ status: "unread" });
    const contradicts = { ...none, cases: reading.cases };
    expect(agreeReadings([contradicts, contradicts]).entry.criminalCases.status).toBe("unread");
  });

  it("leaves a conviction to a person, who can add how the appeal ended", () => {
    const convicted: Reading = {
      ...reading,
      caseCounts: { pending: 0, convicted: 1, page: 17 },
      cases: [{ ...reading.cases[0]!, status: "convicted" }],
    };
    expect(agreeReadings([convicted, convicted]).open).toEqual(["criminalCases"]);
    expect(agreeReadings([reading, reading, convicted]).open).toEqual(["criminalCases"]);
  });

  it("leaves cases unread when a number, a status or the list length differs", () => {
    const item = reading.cases[0]!;
    const variants: Reading[] = [
      { ...reading, cases: [{ ...item, sections: "IPC 143, 189" }] },
      { ...reading, cases: [{ ...item, sections: "IPC 143, 188A" }] },
      { ...reading, cases: [{ ...item, sections: "BNS 143, 188" }] },
      { ...reading, cases: [{ ...item, reference: "FIR 13/2020" }] },
      { ...reading, cases: [{ ...item, status: "convicted" }] },
      { ...reading, caseCounts: { pending: 2, convicted: 0, page: 17 } },
    ];
    for (const variant of variants) {
      expect(agreeReadings([reading, variant]).entry.criminalCases.status).toBe("unread");
    }
  });
});

describe("case text", () => {
  const withSections = (sections: string): Reading => ({
    ...reading,
    cases: [{ ...reading.cases[0]!, sections }],
  });
  const status = (left: string, right = left) =>
    agreeReadings([withSections(left), withSections(right)]).entry.criminalCases.status;

  it("reads the same section written two ways as one", () => {
    expect(status("BNS 296(b), 115(2)", "115(2) BNS 296(b)")).toBe("unread");
    expect(status("BNS 296(b), 115(2)", "BNS 296(B) and 115 (2)")).toBe("declared");
    expect(status("IPC 153-A r/w 34", "IPC 153A r/w 34")).toBe("declared");
    expect(status("IPC 279, 304/A", "IPC 279, 304(A)")).toBe("declared");
    expect(status("IPC 506(ii), TNCP Act 41(vi)(A)")).toBe("declared");
    expect(status("BNS 74, TNPHW Act 1988 section 4", "BNS 74, TNPHW Act 4")).toBe("declared");
    expect(status("BNS 74, TNPHW Act 4", "BNS 74, TNPHW Act 5")).toBe("unread");
    expect(status("TNPHW Act 1988 section 4", "TNPHW Act 1989 section 4")).toBe("unread");
    expect(status("IPC 506(1)", "IPC 506/(1)")).toBe("declared");
    expect(status("IPC 375(iii)", "IPC 375(vii)")).toBe("unread");
  });

  it("ignores a repeated section, but not a different one", () => {
    const repeated = "PC Act 13(2) r/w 13(1)(e), 13(2) r/w 13(1)(b)";
    expect(status(repeated, "PC Act 13(2), 13(1)(e), 13(1)(b)")).toBe("declared");
    expect(status(repeated, "PC Act 13(2), 13(1)(e), 13(1)(c)")).toBe("unread");
    expect(status("BNS 13(2), 7(1)", "BNS 13(1), 7(2)")).toBe("unread");
  });

  it("keeps each section with its law", () => {
    expect(status("IPC 143, BNS 143", "IPC 143, BNS 189")).toBe("unread");
    expect(status("IPC 143, BNS 188", "BNS 143, IPC 188")).toBe("unread");
    expect(status("IPC 143, 188, BNS 188", "IPC 143, BNS 188")).toBe("unread");
    expect(status("I.P.C. 143, 188", "IPC 143 r/w 188")).toBe("declared");
  });

  it("tells lettered sections apart, however many letters", () => {
    expect(status("IPC 153AA", "IPC 153")).toBe("unread");
    expect(status("IPC 376AB", "IPC 376A")).toBe("unread");
    expect(status("IPC 376AB", "IPC 376-AB")).toBe("declared");
  });

  it("does not let a number move between the reference and the sections", () => {
    const moved = withSections("IPC 188");
    const item = { ...moved.cases[0]!, reference: "FIR 12/2020, Example police station IPC 143" };
    expect(agreeReadings([reading, { ...moved, cases: [item] }]).entry.criminalCases.status).toBe(
      "unread",
    );
  });

  it("needs the same number of cases, whichever reading comes first", () => {
    const item = reading.cases[0]!;
    const two = {
      ...reading,
      caseCounts: { pending: 2, convicted: 0, page: 17 },
      cases: [item, { ...item, reference: "FIR 40/2021, Example police station" }],
    };
    expect(agreeReadings([reading, two]).entry.criminalCases.status).toBe("unread");
    expect(agreeReadings([two, reading]).entry.criminalCases.status).toBe("unread");
  });

  it("keeps the shorter text when one reading adds a few words", () => {
    const item = reading.cases[0]!;
    const longer = {
      ...reading,
      cases: [{ ...item, reference: `${item.reference} blocked road` }],
    };
    const kept = agreeReadings([reading, reading]).entry.criminalCases;
    expect(agreeReadings([longer, reading]).entry.criminalCases).toEqual(kept);
    expect(agreeReadings([reading, longer]).entry.criminalCases).toEqual(kept);
  });

  it("accepts a station in another script or without its code, but no other number", () => {
    const item = reading.cases[0]!;
    const withReference = (reference: string) => ({ ...reading, cases: [{ ...item, reference }] });
    const tamil = withReference("FIR 12/2020, மாதிரி காவல் நிலையம்");
    expect(agreeReadings([tamil, reading]).entry.criminalCases.status).toBe("declared");
    const withCode = withReference("FIR 12/2020, மா2, மாதிரி காவல் நிலையம்");
    expect(agreeReadings([withCode, tamil]).entry.criminalCases.status).toBe("declared");
    const otherCode = withReference("FIR 12/2020, மா3, மாதிரி காவல் நிலையம்");
    expect(agreeReadings([withCode, otherCode]).entry.criminalCases.status).toBe("unread");
    const codeB = withReference("FIR 12/2020, B2, மாதிரி காவல் நிலையம்");
    const codeC = withReference("FIR 12/2020, C2, Example police station");
    expect(agreeReadings([codeB, codeC]).entry.criminalCases.status).toBe("unread");
    const joined = withReference("CC12 of 2020, Example police station");
    const cut = withReference("CC 2020, Example police station");
    expect(agreeReadings([joined, cut]).entry.criminalCases.status).toBe("unread");
    const otherNumber = withReference("FIR 13/2020, மாதிரி காவல் நிலையம்");
    expect(agreeReadings([otherNumber, reading]).entry.criminalCases.status).toBe("unread");
    const otherPlace = withReference("FIR 12/2020, Riverside station");
    expect(agreeReadings([otherPlace, reading]).entry.criminalCases.status).toBe("unread");
  });

  it("refuses a reference that only one reading adds a story to", () => {
    const told = {
      ...reading,
      cases: [{ ...reading.cases[0]!, reference: "FIR 12/2020, blocked the road in a protest" }],
    };
    expect(agreeReadings([told, reading]).entry.criminalCases.status).toBe("unread");
  });

  it("keeps only the case number when the names are in two scripts", () => {
    const withReference = (reference: string) => ({
      ...reading,
      cases: [{ ...reading.cases[0]!, reference }],
    });
    const tamil = withReference("FIR 12/2020, மாதிரி காவல் நிலையம்");
    for (const other of ["FIR 12/2020, Example police station", "FIR 12/2020, blocked the road"]) {
      expect(agreeReadings([tamil, withReference(other)]).entry.criminalCases).toMatchObject({
        cases: [{ description: "FIR 12/2020; IPC 143, 188" }],
      });
    }
    const story = withReference("Blocked the road 12/2020");
    expect(agreeReadings([tamil, story]).entry.criminalCases.status).toBe("unread");
  });

  it("needs both readings to cite the same page for a case", () => {
    const moved = { ...reading, cases: [{ ...reading.cases[0]!, page: 4 }] };
    expect(agreeReadings([reading, moved]).entry.criminalCases.status).toBe("unread");
  });

  it("refuses an account of the offence", () => {
    expect(status("IPC 143, blocked the road during a protest")).toBe("unread");
    expect(status("IPC 143, சாலை மறியல்")).toBe("unread");
    expect(status("Representation of the People Act 1951, section 123")).toBe("declared");
  });
});

describe("textSimilarity", () => {
  it("compares Tamil as well as English", () => {
    expect(textSimilarity("இளங்கலை பட்டம்", "இளங்கலை  பட்டம்.")).toBe(1);
    expect(textSimilarity("இளங்கலை பட்டம்", "பத்தாம் வகுப்பு")).toBeLessThan(0.5);
    expect(textSimilarity("", "B.A.")).toBe(0);
  });
});

describe("parseReadingsArgs", () => {
  it("needs two different files", () => {
    expect(parseReadingsArgs(["a.json", "b.json", "--dry-run"])).toEqual({
      files: ["a.json", "b.json"],
      dryRun: true,
      electionId: null,
    });
    expect(() => parseReadingsArgs(["a.json"])).toThrow(/two different files/);
    expect(() => parseReadingsArgs(["a.json", "a.json"])).toThrow(/two different files/);
    expect(() => parseReadingsArgs(["a.json", "b.json", "./a.json"])).toThrow(/only once/);
  });

  it("takes the election whose affidavits it may change, wherever the option stands", () => {
    const parsed = { files: ["a.json", "b.json"], dryRun: false, electionId: "tn-ls-2024" };
    expect(parseReadingsArgs(["--election", "tn-ls-2024", "a.json", "b.json"])).toEqual(parsed);
    expect(parseReadingsArgs(["a.json", "b.json", "--election", "tn-ls-2024"])).toEqual(parsed);
    expect(() => parseReadingsArgs(["a.json", "b.json", "--election", "tn-ls-1999"])).toThrow(
      /Unknown election/,
    );
    expect(() => parseReadingsArgs(["a.json", "b.json", "--election"])).toThrow(/Unknown election/);
  });
});

describe("refuseSharedForms", () => {
  it.effect("stops when one PDF is stored for two candidates", () =>
    Effect.gen(function* () {
      yield* refuseSharedForms([{ portalId: "11", holders: 1 }]);
      const error = yield* Effect.flip(
        refuseSharedForms([
          { portalId: "11", holders: 1 },
          { portalId: "12", holders: 2 },
        ]),
      );
      expect(error.message).toMatch(/PDF of affidavit 12 is stored .* wrong-forms\.ts/);
    }),
  );
});

describe("refuseSharedIds", () => {
  it.effect("stops when one affidavit number belongs to two candidates", () =>
    Effect.gen(function* () {
      yield* refuseSharedIds([{ portalId: "11" }, { portalId: "12" }]);
      const error = yield* Effect.flip(
        refuseSharedIds([{ portalId: "11" }, { portalId: "12" }, { portalId: "11" }]),
      );
      expect(error.message).toMatch(/affidavit 11 is stored .* --election/);
    }),
  );
});
