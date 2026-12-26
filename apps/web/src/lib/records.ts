import {
  formatNumber,
  formatPercent,
  labels,
  type Locale,
  localizedName,
  reportName,
} from "@team-republic/client";
import type {
  ConstituencySummary,
  ElectionRecords,
  RecordFigures,
  RecordSeat,
  SeatRecord,
  SeatRecordKind,
  WomenElected,
} from "@team-republic/contracts";
import { displayName } from "./names.ts";

export type RecordKind = SeatRecordKind | "women-elected" | "different-party" | "same-party";

export type PartyRecordKind = "different-party" | "same-party";

export interface RecordValue {
  readonly number: string;
  readonly unit: string | null;
}

const NAMES_THE_WINNER: ReadonlySet<SeatRecordKind> = new Set([
  "closest-win",
  "largest-margin",
  "smallest-winning-share",
  "youngest-winner",
  "oldest-winner",
]);

export const namesTheWinner = (kind: SeatRecordKind): boolean => NAMES_THE_WINNER.has(kind);

export const seatValue = (
  kind: SeatRecordKind,
  { value, figures }: Pick<RecordSeat, "value" | "figures">,
  locale: Locale,
): RecordValue => {
  const L = labels[locale].records;
  if (figures.type === "share") return { number: formatPercent(value, locale), unit: null };
  const number = formatNumber(value, locale);
  if (figures.type === "lead") return { number, unit: L.votes(value) };
  return { number, unit: kind === "most-candidates" ? L.candidates : L.yearsOld };
};

const shareFact = (
  kind: SeatRecordKind,
  { part, whole }: Extract<RecordFigures, { type: "share" }>,
  locale: Locale,
): string => {
  const L = labels[locale].records;
  const fact =
    kind === "highest-nota"
      ? L.notaFact
      : kind === "smallest-winning-share"
        ? L.winningShareFact
        : L.turnoutFact;
  return fact(formatNumber(part, locale), formatNumber(whole, locale));
};

export const seatFact = (
  kind: SeatRecordKind,
  { value, figures }: Pick<RecordSeat, "value" | "figures">,
  locale: Locale,
): string => {
  const L = labels[locale].records;
  switch (figures.type) {
    case "lead":
      return L.leadFact(
        formatNumber(figures.winnerVotes, locale),
        formatNumber(figures.runnerUpVotes, locale),
      );
    case "share":
      return shareFact(kind, figures, locale);
    case "count":
      return kind === "most-candidates"
        ? L.candidatesFact(formatNumber(value, locale))
        : L.ageFact(formatNumber(value, locale));
  }
};

export const otherDistrict = (
  { name, district }: ConstituencySummary,
  locale: Locale,
): string | null => {
  const inDistrict = district === null ? null : localizedName(district, locale);
  return inDistrict?.toLowerCase() === displayName(name, locale).toLowerCase() ? null : inDistrict;
};

export const placeName = (constituency: ConstituencySummary, locale: Locale): string => {
  const seat = displayName(constituency.name, locale);
  const district = otherDistrict(constituency, locale);
  return district === null ? seat : `${seat} (${district})`;
};

export const womenFact = ({ won, seats }: WomenElected, locale: Locale): string =>
  labels[locale].records.womenFact(formatNumber(won, locale), formatNumber(seats, locale));

export const partyFact = (
  kind: PartyRecordKind,
  { differentEveryTime, sameEveryTime, seatsCompared, years }: ElectionRecords["partyChanges"],
  locale: Locale,
): string => {
  const L = labels[locale].records;
  const [fact, seats] =
    kind === "different-party"
      ? [L.differentPartyFact, differentEveryTime]
      : [L.samePartyFact, sameEveryTime];
  return fact(
    formatNumber(seats.length, locale),
    seats.length,
    formatNumber(seatsCompared, locale),
    years.join(", "),
  );
};

export const holders = <T extends { readonly place: number }>(rows: ReadonlyArray<T>) =>
  rows.filter((row) => row.place === 1);

export const followers = <T extends { readonly place: number }>(rows: ReadonlyArray<T>) =>
  rows.filter((row) => row.place !== 1);

const sourceLines = (sources: ReadonlyArray<string>, locale: Locale): ReadonlyArray<string> =>
  [...new Set(sources)].map((source) => labels[locale].eciSource(source));

const recordText = (
  records: Pick<ElectionRecords, "house" | "firstYear" | "lastYear">,
  kind: RecordKind,
  { number, unit }: RecordValue,
  facts: ReadonlyArray<string>,
  sources: ReadonlyArray<string>,
  locale: Locale,
): string => {
  const L = labels[locale];
  return [
    `${L.records.kinds[kind]}: ${unit === null ? number : `${number} ${unit}`}`,
    ...facts,
    "",
    L.records.scope[records.house](records.firstYear, records.lastYear),
    ...sourceLines(sources, locale),
    L.appName,
  ].join("\n");
};

export const turnoutLeftOutNote = (
  turnoutLeftOut: ElectionRecords["turnoutLeftOut"],
  locale: Locale,
): ReadonlyArray<string> =>
  turnoutLeftOut.length === 0
    ? []
    : [
        labels[locale].records.turnoutLeftOut(
          turnoutLeftOut
            .map(
              ({ election, constituency }) =>
                `${displayName(constituency.name, locale)} ${election.year}`,
            )
            .join(", "),
        ),
      ];

export const womenLeftOutNote = (
  years: ElectionRecords["womenNotRecorded"],
  locale: Locale,
): ReadonlyArray<string> =>
  years.length === 0 ? [] : [labels[locale].records.womenLeftOut(years.join(", "))];

export const seatRecordText = (
  records: Pick<ElectionRecords, "house" | "firstYear" | "lastYear" | "turnoutLeftOut">,
  { kind, sinceYear, seats }: SeatRecord,
  locale: Locale,
): string => {
  const first = holders(seats);
  const [holder] = first;
  if (holder === undefined) return "";
  return recordText(
    { ...records, firstYear: sinceYear },
    kind,
    seatValue(kind, holder, locale),
    [
      ...first.flatMap((seat) => [
        `${placeName(seat.constituency, locale)}, ${seat.election.year}`,
        seatFact(kind, seat, locale),
      ]),
      ...(kind === "highest-turnout" || kind === "lowest-turnout"
        ? turnoutLeftOutNote(records.turnoutLeftOut, locale)
        : []),
    ],
    first.map(({ election, source }) => reportName(election, source.title, locale)),
    locale,
  );
};

export const womenRecordText = (
  records: Pick<ElectionRecords, "house" | "firstYear" | "lastYear" | "womenNotRecorded">,
  rows: ReadonlyArray<WomenElected>,
  locale: Locale,
): string => {
  const first = holders(rows);
  return recordText(
    records,
    "women-elected",
    {
      number: formatNumber(first[0]?.won ?? 0, locale),
      unit: labels[locale].records.women,
    },
    [
      ...first.map((row) => `${row.election.year}: ${womenFact(row, locale)}`),
      ...womenLeftOutNote(records.womenNotRecorded, locale),
    ],
    first.flatMap(({ election, sources }) =>
      sources.map(({ title }) => reportName(election, title, locale)),
    ),
    locale,
  );
};

export const partyRecordText = (
  { house, partyChanges }: ElectionRecords,
  kind: PartyRecordKind,
  locale: Locale,
): string => {
  const { years } = partyChanges;
  const count =
    kind === "different-party"
      ? partyChanges.differentEveryTime.length
      : partyChanges.sameEveryTime.length;
  const L = labels[locale].records;
  return recordText(
    { house, firstYear: Math.min(...years), lastYear: Math.max(...years) },
    kind,
    { number: formatNumber(count, locale), unit: L.constituencies(count) },
    [partyFact(kind, partyChanges, locale), L.boundariesNote],
    [L.reportsOf(years.join(", "))],
    locale,
  );
};
