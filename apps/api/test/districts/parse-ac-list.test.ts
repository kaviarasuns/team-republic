import { describe, expect, it } from "@effect/vitest";
import { combineAcLists, parseAcList } from "../../src/districts/parse-ac-list.ts";

type Counts = readonly [number, number, number, number];

interface District {
  readonly name: string;
  readonly acs: ReadonlyArray<{ readonly ac: string; readonly counts: Counts }>;
  readonly total?: Counts;
}

const countCells = (counts: Counts, tag: "td" | "th") =>
  counts.map((value) => `<${tag} style="text-align:right"> ${value} </${tag}>`).join("");

const sum = (rows: ReadonlyArray<Counts>): Counts =>
  rows.reduce<Counts>(
    (acc, row) => [acc[0] + row[0], acc[1] + row[1], acc[2] + row[2], acc[3] + row[3]],
    [0, 0, 0, 0],
  );

const page = (districts: ReadonlyArray<District>, options: { grandTotal?: Counts } = {}) => {
  let serial = 0;
  const body = districts.map((district, index) => {
    const rows = district.acs.map(({ ac, counts }, acIndex) => {
      serial += 1;
      const opening =
        acIndex === 0
          ? `<td rowspan=${district.acs.length} style="vertical-align:middle;"> ${index + 1}-${district.name} </td>`
          : "";
      return `<tr><td style="text-align:center"> ${serial} </td>${opening}<td> ${ac} </td>${countCells(counts, "td")}</tr>`;
    });
    const total = district.total ?? sum(district.acs.map((row) => row.counts));
    rows.push(`<tr style="color:#FFF"><th colspan="3"> Total </th>${countCells(total, "th")}</tr>`);
    return rows.join("\n");
  });
  const grand = options.grandTotal ?? sum(districts.flatMap((d) => d.acs.map((row) => row.counts)));
  return `<html><body><table class="table">
<tr><th>Sl No</th><th>No. and Name of the District</th><th>No. and Name of the AC</th><th>Male</th><th>Female</th><th>Third Gender</th><th>Total</th></tr>
${body.join("\n")}
<tr><th colspan="3"> Grand Total </th>${countCells(grand, "th")}</tr>
</table></body></html>`;
};

const englishDistricts: ReadonlyArray<District> = [
  {
    name: "Northfield",
    acs: [
      { ac: "1-Alpha Nagar", counts: [10, 12, 1, 23] },
      { ac: "3-Gamma (SC)", counts: [5, 6, 0, 11] },
    ],
  },
  {
    name: "South &amp; Hills",
    acs: [
      { ac: "2-Beta (ST)", counts: [7, 8, 0, 15] },
      { ac: "4-Delta", counts: [1, 2, 0, 3] },
    ],
  },
];

const tamilDistricts: ReadonlyArray<District> = [
  {
    name: "வடபுலம்",
    acs: [
      { ac: "1-ஆல்பா நகர்", counts: [10, 12, 1, 23] },
      { ac: "3-காமா (தனி)", counts: [5, 6, 0, 11] },
    ],
  },
  {
    name: "தென்மலை",
    acs: [
      { ac: "2-பீட்டா (ப.கு.)", counts: [7, 8, 0, 15] },
      { ac: "4-டெல்டா", counts: [1, 2, 0, 3] },
    ],
  },
];

describe("parseAcList", () => {
  it("carries each district down its rows and keeps names as printed", () => {
    const rows = parseAcList(page(englishDistricts));
    expect(
      rows.map((row) => [
        row.serial,
        row.districtNumber,
        row.districtName,
        row.acNumber,
        row.acName,
      ]),
    ).toEqual([
      [1, 1, "Northfield", 1, "Alpha Nagar"],
      [2, 1, "Northfield", 3, "Gamma (SC)"],
      [3, 2, "South & Hills", 2, "Beta (ST)"],
      [4, 2, "South & Hills", 4, "Delta"],
    ]);
    expect(rows[0]?.electors).toEqual({ male: 10, female: 12, thirdGender: 1, total: 23 });
  });

  it("rejects a row whose counts do not add up to its total", () => {
    const broken = [
      { ...englishDistricts[0]!, acs: [{ ac: "1-Alpha Nagar", counts: [10, 12, 1, 24] as const }] },
    ];
    expect(() => parseAcList(page(broken))).toThrow(/not the printed total 24/);
  });

  it("rejects a district total that is not the sum of its rows", () => {
    const broken = [{ ...englishDistricts[0]!, total: [16, 17, 1, 34] as const }];
    expect(() => parseAcList(page(broken))).toThrow(/Northfield total is not the sum/);
  });

  it("rejects a grand total that is not the sum of every row", () => {
    expect(() => parseAcList(page(englishDistricts, { grandTotal: [1, 1, 1, 3] }))).toThrow(
      /grand total is not the sum/,
    );
  });

  it("rejects a district whose rowspan does not match its rows", () => {
    const html = page(englishDistricts).replace("rowspan=2", "rowspan=3");
    expect(() => parseAcList(html)).toThrow(/total comes 1 rows early/);
  });

  it("rejects a page with more than one table", () => {
    expect(() => parseAcList(`${page(englishDistricts)}<table></table>`)).toThrow(
      /expected one table, found 2/,
    );
  });
});

describe("combineAcLists", () => {
  it("pairs the English and Tamil rows and reads the reservation from the English suffix", () => {
    const entries = combineAcLists(
      parseAcList(page(englishDistricts)),
      parseAcList(page(tamilDistricts)),
      4,
    );
    expect(entries.find((entry) => entry.acNumber === 2)).toEqual({
      serial: 3,
      acNumber: 2,
      acNameEn: "Beta (ST)",
      acNameTa: "பீட்டா (ப.கு.)",
      reservation: "ST",
      districtNumber: 2,
      districtEn: "South & Hills",
      districtTa: "தென்மலை",
    });
    expect(entries.map((entry) => entry.reservation)).toEqual(["GEN", "SC", "ST", "GEN"]);
  });

  it("rejects pages that disagree on a row's counts", () => {
    const tamil = tamilDistricts.map((district, index) =>
      index === 1
        ? { ...district, acs: [district.acs[0]!, { ac: "4-டெல்டா", counts: [1, 3, 0, 4] as const }] }
        : district,
    );
    expect(() =>
      combineAcLists(parseAcList(page(englishDistricts)), parseAcList(page(tamil)), 4),
    ).toThrow(/row 4 \(AC 4\): the Tamil page prints a different row/);
  });

  it("rejects an English name on the Tamil page", () => {
    const rows = parseAcList(page(englishDistricts));
    expect(() => combineAcLists(rows, rows, 4)).toThrow(
      /AC 1: the Tamil page prints "Alpha Nagar"/,
    );
  });

  it("rejects a district whose Tamil name differs from the AC with the same English name", () => {
    const english = englishDistricts.map((district, index) =>
      index === 1 ? { ...district, name: "Delta" } : district,
    );
    expect(() =>
      combineAcLists(parseAcList(page(english)), parseAcList(page(tamilDistricts)), 4),
    ).toThrow(/Delta is "தென்மலை" as a district and "டெல்டா" as AC 4/);
  });

  it("rejects a list that does not cover every AC once", () => {
    const rows = parseAcList(page(englishDistricts));
    expect(() => combineAcLists(rows, rows, 5)).toThrow(/ACs 1 to 5 once each/);
  });
});
