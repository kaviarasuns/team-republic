import type {
  ConstituencyId,
  ConstituencyOutcome,
  LocalizedName,
  Reservation,
} from "@team-republic/contracts";
import { describe, expect, it } from "vitest";
import { fileLetter, filterSeats, groupKind, groupSeats, stepSeat } from "../src/lib/directory.ts";

const seat = (
  number: number,
  name: LocalizedName,
  options: { district?: LocalizedName; reservation?: Reservation } = {},
): ConstituencyOutcome =>
  ({
    constituency: {
      id: `ac-${number}` as ConstituencyId,
      number,
      name,
      reservation: options.reservation ?? "GEN",
      district: options.district ?? null,
    },
    winner: null,
    totalVotes: 0,
    margin: null,
    marginShare: null,
  }) as ConstituencyOutcome;

const north = { en: "North", ta: null };
const south = { en: "South", ta: null };

describe("groupKind", () => {
  it("groups by district only when every seat has one", () => {
    expect(groupKind([seat(1, { en: "A", ta: null }, { district: north })])).toBe("district");
    expect(
      groupKind([
        seat(1, { en: "A", ta: null }, { district: north }),
        seat(2, { en: "B", ta: null }),
      ]),
    ).toBe("letter");
    expect(groupKind([])).toBe("letter");
  });
});

describe("groupSeats", () => {
  it("orders districts by their lowest AC number and seats by number", () => {
    const seats = [
      seat(3, { en: "Gamma", ta: null }, { district: south }),
      seat(2, { en: "Beta", ta: null }, { district: north }),
      seat(1, { en: "Alpha", ta: null }, { district: south }),
    ];
    const groups = groupSeats(seats, "district", "en");
    expect(groups.map((g) => g.label)).toEqual(["South", "North"]);
    expect(groups[0]?.seats.map((s) => s.constituency.number)).toEqual([1, 3]);
    expect(groups.map((g) => g.districtSlug)).toEqual(["south", "north"]);
  });

  it("files names by first letter, alphabetically", () => {
    const seats = [
      seat(1, { en: "Madurai East", ta: null }),
      seat(2, { en: "Ambur", ta: null }),
      seat(3, { en: "Arcot", ta: null }),
      seat(4, { en: "Dr. Radhakrishnan Nagar", ta: null }),
    ];
    const groups = groupSeats(seats, "letter", "en");
    expect(groups.map((g) => g.label)).toEqual(["A", "D", "M"]);
    expect(groups[0]?.seats.map((s) => s.constituency.number)).toEqual([2, 3]);
  });

  it("files a Tamil name under its base letter and falls back to English", () => {
    expect(fileLetter("காட்பாடி", "ta")).toBe("க");
    expect(fileLetter("  (Salem)", "en")).toBe("S");
    const groups = groupSeats(
      [seat(1, { en: "Katpadi", ta: "காட்பாடி" }), seat(2, { en: "Kolathur", ta: null })],
      "letter",
      "ta",
    );
    expect(groups.map((g) => g.label).sort()).toEqual(["K", "க"].sort());
  });
});

describe("filterSeats", () => {
  const seats = [
    seat(12, { en: "Perambur", ta: "பெரம்பூர்" }),
    seat(16, { en: "Egmore", ta: null }, { reservation: "SC" }),
    seat(120, { en: "Coimbatore (South)", ta: null }),
  ];

  it("matches the AC number from its start", () => {
    expect(filterSeats(seats, "12", "all", "en").map((s) => s.constituency.number)).toEqual([
      12, 120,
    ]);
  });

  it("matches either language and the reservation", () => {
    expect(filterSeats(seats, "பெர", "all", "en")).toHaveLength(1);
    expect(filterSeats(seats, "south", "all", "en")).toHaveLength(1);
    expect(filterSeats(seats, "", "SC", "en").map((s) => s.constituency.number)).toEqual([16]);
  });
});

describe("stepSeat", () => {
  const order = ["a", "b", "c"] as ConstituencyId[];
  it("moves within the list and stops at the ends", () => {
    expect(stepSeat(order, "b" as ConstituencyId, 1)).toBe("c");
    expect(stepSeat(order, "b" as ConstituencyId, -1)).toBe("a");
    expect(stepSeat(order, "c" as ConstituencyId, 1)).toBeNull();
    expect(stepSeat(order, "z" as ConstituencyId, 1)).toBeNull();
  });
});
