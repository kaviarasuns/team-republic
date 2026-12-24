import { describe, expect, it } from "@effect/vitest";
import { agreeDetails, countUnread, type DetailReading } from "../../src/affidavits/details.ts";

const reading: DetailReading = {
  affidavitId: "1",
  income: { page: 3, rows: [{ holder: "self", year: "2024-25", rupees: 500_000 }] },
  movable: {
    cash: { page: 5, self: [20_000], spouse: [10_000] },
    vehicles: { page: 5, self: [300_000, 40_000] },
    other: { page: 6 },
    total: { page: 6, self: [360_000], spouse: [10_000] },
  },
  vehicleNotes: { self: "Example Hatchback (2019); Example Scooter (2015)" },
  jewelleryNotes: {},
  immovable: { agricultural: { page: 7, self: [900_000] }, total: { page: 8, self: [900_000] } },
  propertyNotes: { agricultural: { self: { count: 2, area: "3.5 acres", inherited: "all" } } },
  liabilities: { total: { page: 9 } },
  governmentDues: {},
  disputed: { page: 10 },
  profession: { page: 10, self: "Farmer", spouse: "Nil" },
  incomeSources: { page: 10, self: "Farming" },
  contracts: { page: 10, text: "none" },
};
const row = (details: ReturnType<typeof agreeDetails>, kind: string) =>
  details.sections.flatMap(({ rows }) => rows).find((entry) => entry.kind === kind);

describe("agreeDetails", () => {
  it("saves what two readings agree on and leaves out what is nil", () => {
    const details = agreeDetails([reading, reading]);
    expect(row(details, "vehicles")).toEqual({
      kind: "vehicles",
      page: 5,
      cells: [
        {
          holder: "self",
          rupees: 340_000,
          note: "Example Hatchback (2019); Example Scooter (2015)",
          property: null,
        },
      ],
    });
    expect(row(details, "agricultural")?.cells[0]?.property).toEqual({
      count: 2,
      area: "3.5 acres",
      inherited: "all",
    });
    expect(row(details, "otherMovable")?.cells).toEqual([]);
    expect(details.income?.rows).toEqual([{ holder: "self", year: "2024-25", rupees: 500_000 }]);
    expect(details.statements.find(({ kind }) => kind === "contracts")).toMatchObject({
      read: true,
      text: null,
    });
    expect(countUnread(details)).toBe(0);
  });

  it("marks a figure as unread when only one reading has it or the two differ", () => {
    const other: DetailReading = {
      ...reading,
      income: { page: 3, rows: [] },
      movable: {
        ...reading.movable,
        cash: { page: 5, self: [200_000] },
        other: { page: 6, self: null },
      },
      profession: { page: 10, self: "Doctor", spouse: "Nil" },
    };
    const details = agreeDetails([reading, other]);
    expect(row(details, "cash")?.cells.map(({ rupees }) => rupees)).toEqual([null, null]);
    expect(row(details, "otherMovable")?.cells.map(({ rupees }) => rupees)).toEqual([null]);
    expect(details.income?.rows[0]?.rupees).toBeNull();
    expect(details.statements[0]).toMatchObject({ kind: "profession", read: false, text: null });
    expect(countUnread(details)).toBe(5);
  });

  it("accepts readings that rounded the paise differently", () => {
    const other = { ...reading, movable: { cash: { page: 5, self: [20_001], spouse: [10_000] } } };
    expect(row(agreeDetails([reading, other]), "cash")?.cells[0]?.rupees).toBe(20_000);
  });

  it.each([
    "98765 43210",
    "account 1234-5678-9012",
    "TN 01 AB 1234",
    "ABCDE1234F",
    "a@example.com",
    "account 123456789012",
  ])("drops a note with a private detail: %s", (detail) => {
    const private_ = { ...reading, vehicleNotes: { self: `Example Hatchback ${detail}` } };
    expect(row(agreeDetails([private_, private_]), "vehicles")?.cells[0]?.note).toBeNull();
  });

  it("keeps the page only when two readings agree on it", () => {
    const later = {
      ...reading,
      movable: { cash: { page: 6, self: [20_000], spouse: [10_000] } },
    };
    expect(row(agreeDetails([reading, later]), "cash")).toMatchObject({
      page: null,
      cells: [{ rupees: 20_000 }, { rupees: 10_000 }],
    });
    expect(row(agreeDetails([reading, later, later]), "cash")?.page).toBe(6);
    expect(row(agreeDetails([reading, reading, later, later]), "cash")?.page).toBeNull();
  });

  it("keeps an agreed figure when neither reading gives its page", () => {
    const unpaged = { ...reading, movable: { cash: { page: null, self: [20_000] } } };
    expect(row(agreeDetails([unpaged, unpaged]), "cash")).toMatchObject({
      page: null,
      cells: [{ rupees: 20_000 }],
    });
  });

  it("leaves out a row that two readings do not find on the form", () => {
    const without = { ...reading, movable: { cash: null } };
    expect(row(agreeDetails([without, without]), "cash")).toBeUndefined();
  });

  it("does not turn an unreadable statement into nil", () => {
    const unread = { ...reading, contracts: { page: 10, text: null } };
    expect(
      agreeDetails([unread, unread]).statements.find(({ kind }) => kind === "contracts"),
    ).toMatchObject({ read: false, text: null });
  });

  it("adds the dependants together for each year", () => {
    const two: DetailReading = {
      ...reading,
      income: {
        page: 3,
        rows: [
          { holder: "dependant1", year: "2024-25", rupees: 100 },
          { holder: "dependant2", year: "2024-25", rupees: 200 },
        ],
      },
    };
    expect(agreeDetails([two, two]).income?.rows).toEqual([
      { holder: "dependants", year: "2024-25", rupees: 300 },
    ]);
  });
});
