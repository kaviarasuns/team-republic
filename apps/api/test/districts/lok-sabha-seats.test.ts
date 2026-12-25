import { describe, expect, it } from "@effect/vitest";
import { withSiteSpellings } from "../../src/districts/lok-sabha-seat-spellings.ts";
import {
  combineLokSabhaSeats,
  type LokSabhaSeatEntry,
  parseLokSabhaSeats,
} from "../../src/districts/parse-lok-sabha-seats.ts";

type Counts = readonly [number, number, number, number];

interface Seat {
  readonly title: string;
  readonly acs: ReadonlyArray<{ readonly ac: number; readonly counts: Counts }>;
  readonly total?: Counts;
  readonly rowspan?: number;
}

const cells = (counts: Counts) => counts.map((value) => `<td>${value}</td>`).join("");

const sum = (rows: ReadonlyArray<Counts>): Counts =>
  rows.reduce<Counts>(
    (acc, row) => [acc[0] + row[0], acc[1] + row[1], acc[2] + row[2], acc[3] + row[3]],
    [0, 0, 0, 0],
  );

const page = (seats: ReadonlyArray<Seat>, grandTotal?: Counts) => {
  const body = seats.flatMap((seat, index) => {
    const span = seat.rowspan ?? seat.acs.length;
    return [
      ...seat.acs.map(
        ({ ac, counts }, at) =>
          `<tr><td>1</td>${at === 0 ? `<td rowspan="${span}">${index + 1}</td><td rowspan="${span}">${seat.title}</td>` : ""}<td>${ac}</td><td>AC ${ac}</td>${cells(counts)}</tr>`,
      ),
      `<tr><td colspan="5">Total</td>${cells(seat.total ?? sum(seat.acs.map((row) => row.counts)))}</tr>`,
    ];
  });
  const grand = grandTotal ?? sum(seats.flatMap((seat) => seat.acs.map((row) => row.counts)));
  return `<table><tr>${"<th>Heading</th>".repeat(9)}</tr>${body.join("")}<tr><td colspan="5">Grand Total</td>${cells(grand)}</tr></table>`;
};

const seats = (titles: readonly [string, string]): ReadonlyArray<Seat> => [
  {
    title: titles[0],
    acs: [
      { ac: 1, counts: [10, 12, 1, 23] },
      { ac: 3, counts: [5, 6, 0, 11] },
    ],
  },
  { title: titles[1], acs: [{ ac: 2, counts: [7, 8, 0, 15] }] },
];

const english = seats(["ALPHA - SC", "BETA NORTH - GEN"]);
const tamil = seats(["ஆல்பா - SC", "பீட்டா வடக்கு - பொது"]);
const expected = { seats: 2, acs: 3 };

const combine = (en: ReadonlyArray<Seat>, ta: ReadonlyArray<Seat>) =>
  combineLokSabhaSeats(parseLokSabhaSeats(page(en)), parseLokSabhaSeats(page(ta)), expected);

describe("parseLokSabhaSeats", () => {
  it("reads each seat with its category and Assembly seats", () => {
    expect(
      parseLokSabhaSeats(page(english)).map((seat) => [
        seat.number,
        seat.name,
        seat.category,
        seat.segments.map((segment) => segment.acNumber),
      ]),
    ).toEqual([
      [1, "ALPHA", "SC", [1, 3]],
      [2, "BETA NORTH", "GEN", [2]],
    ]);
  });

  it.each([
    ["a seat total that is off", [{ ...english[0]!, total: [1, 1, 0, 2] as Counts }], undefined],
    ["a grand total that is off", english, [1, 1, 0, 2] as Counts],
    ["a seat with a missing row", [{ ...english[0]!, rowspan: 3 }], undefined],
  ])("rejects %s", (_, printed, grandTotal) => {
    expect(() => parseLokSabhaSeats(page(printed, grandTotal))).toThrow(
      /not the sum|its cell spans 3/,
    );
  });

  it("rejects a page that is cut short", () => {
    const html = page(english);
    expect(() => parseLokSabhaSeats(html.slice(0, html.indexOf("<tr><td colspan")))).toThrow(
      /has no total row/,
    );
  });
});

describe("combineLokSabhaSeats", () => {
  it("joins the two pages", () => {
    expect(combine(english, tamil)).toEqual([
      { number: 1, nameEn: "ALPHA", nameTa: "ஆல்பா", reservation: "SC", acNumbers: [1, 3] },
      {
        number: 2,
        nameEn: "BETA NORTH",
        nameTa: "பீட்டா வடக்கு",
        reservation: "GEN",
        acNumbers: [2],
      },
    ]);
  });

  it("rejects pages with different figures, categories or a name left in English", () => {
    const changed = [{ ...tamil[0]!, acs: [...tamil[0]!.acs].reverse() }, tamil[1]!];
    expect(() => combine(english, changed)).toThrow(/different rows/);
    expect(() => combine(english, seats(["ஆல்பா - பொது", "பீட்டா - பொது"]))).toThrow(/category/);
    expect(() => combine(english, seats(["Alpha - SC", "பீட்டா - பொது"]))).toThrow(/prints "Alpha"/);
  });

  it("rejects a missing seat or Assembly seat", () => {
    expect(() => combine(english.slice(0, 1), tamil)).toThrow(/expected 2 Lok Sabha seats/);
    const other = (list: ReadonlyArray<Seat>) => [
      list[0]!,
      { ...list[1]!, acs: [{ ac: 4, counts: [7, 8, 0, 15] as Counts }] },
    ];
    expect(() => combine(other(english), other(tamil))).toThrow(/ACs 1 to 3 once each/);
  });
});

describe("withSiteSpellings", () => {
  const entry = (fields: Partial<LokSabhaSeatEntry>): LokSabhaSeatEntry => ({
    number: 1,
    nameEn: "ALPHA",
    nameTa: "ஆல்பா",
    reservation: "GEN",
    acNumbers: [1],
    ...fields,
  });
  const dharmapuri = entry({ number: 10, nameEn: "DHARMAPURI", nameTa: "தர்மபுரி" });

  it("takes the listed spelling, which must be the site's", () => {
    expect(withSiteSpellings([dharmapuri], [{ en: "Dharmapuri", ta: "தருமபுரி" }])[0]?.nameTa).toBe(
      "தருமபுரி",
    );
  });

  it("stops when the page no longer prints the listed text", () => {
    expect(() => withSiteSpellings([{ ...dharmapuri, nameTa: "தருமபுரி" }], [])).toThrow(
      /is listed/,
    );
  });

  it("stops when a place would get two Tamil names", () => {
    expect(() => withSiteSpellings([entry({})], [{ en: "Alpha", ta: "அல்பா" }])).toThrow(
      /as an Assembly seat or district/,
    );
  });
});
