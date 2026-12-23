import { ingestFail } from "../ingest/errors.ts";
import type { AcListRow } from "./parse-ac-list.ts";

export const TAMIL_PAGE_MISPRINTS = {
  districts: [{ number: 8, printed: "செஞ்சி", corrected: "விழுப்புரம்" }],
  seats: [{ number: 70, printed: "Gingee", corrected: "செஞ்சி" }],
} as const;

type Misprint = {
  readonly number: number;
  readonly printed: string;
  readonly corrected: string;
};

const correct = (misprints: ReadonlyArray<Misprint>, number: number, printed: string): string => {
  const misprint = misprints.find((entry) => entry.number === number);
  if (misprint === undefined) return printed;
  if (misprint.printed !== printed) {
    ingestFail(`Tamil page prints "${printed}" where the misprint "${misprint.printed}" is listed`);
  }
  return misprint.corrected;
};

export const correctTamilPage = (rows: ReadonlyArray<AcListRow>): ReadonlyArray<AcListRow> =>
  rows.map((row) => ({
    ...row,
    acName: correct(TAMIL_PAGE_MISPRINTS.seats, row.acNumber, row.acName),
    districtName: correct(TAMIL_PAGE_MISPRINTS.districts, row.districtNumber, row.districtName),
  }));
