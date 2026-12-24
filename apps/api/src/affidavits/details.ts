import type {
  AffidavitCell,
  AffidavitDetails,
  AffidavitHolder,
  AffidavitRowKind,
  AffidavitSectionKind,
  AffidavitStatement,
} from "@team-republic/contracts";
import { Schema } from "effect";
import { agreed, digitGroups, Page, Rupees, textSimilarity, tidy } from "./readings.ts";

const HOLDERS = ["self", "spouse", "huf", "dependants"] as const;
const PAISE_ROUNDING = 2;
const SAME_NOTE = 0.6;
const SAME_STATEMENT = 0.8;
const MAX_NOTE_CHARS = 240;
const MAX_STATEMENT_CHARS = 450;
const NOTHING = /^(?:|none|nil|na|n\/?a|no|not applicable|-+|இல்லை|ஏதுமில்லை|பொருந்தாது)\.?$/i;
const PRIVATE =
  /\d(?:[\s-]*\d){8,}|\S@\S|\b[A-Z]{5}\d{4}[A-Z]\b|\b[A-Z]{2}[\s-]?\d{1,2}[\s-]?[A-Z]{1,3}[\s-]?\d{4}\b/i;

const optional = <S extends Schema.Top>(schema: S) => Schema.optional(Schema.NullOr(schema));

const Amounts = Schema.NullOr(Schema.Array(Schema.NullOr(Rupees)));
const Row = Schema.Struct({
  page: Schema.NullOr(Page),
  self: Schema.optional(Amounts),
  spouse: Schema.optional(Amounts),
  huf: Schema.optional(Amounts),
  dependants: Schema.optional(Amounts),
});
type Row = typeof Row.Type;
const Rows = Schema.Record(Schema.String, Schema.NullOr(Row));
const Notes = Schema.Record(Schema.String, Schema.NullOr(Schema.String));
const Holding = Schema.Struct({
  count: optional(Schema.Int),
  area: optional(Schema.String),
  inherited: optional(Schema.String),
});

export const DetailReading = Schema.Struct({
  affidavitId: Schema.String.check(Schema.isPattern(/^\d+$/)),
  income: Schema.NullOr(
    Schema.Struct({
      page: Schema.NullOr(Page),
      rows: Schema.Array(
        Schema.Struct({
          holder: Schema.String.check(Schema.isPattern(/^(?:self|spouse|huf|dependant\d*)$/)),
          year: Schema.String.check(Schema.isPattern(/^20\d\d-\d\d$/)),
          rupees: Schema.NullOr(Rupees),
        }),
      ),
    }),
  ),
  movable: Rows,
  vehicleNotes: optional(Notes),
  jewelleryNotes: optional(Notes),
  immovable: Rows,
  propertyNotes: optional(
    Schema.Record(Schema.String, optional(Schema.Record(Schema.String, optional(Holding)))),
  ),
  liabilities: Rows,
  governmentDues: Rows,
  disputed: Schema.NullOr(Row),
  profession: Schema.NullOr(
    Schema.Struct({
      self: optional(Schema.String),
      spouse: optional(Schema.String),
      page: Schema.NullOr(Page),
    }),
  ),
  incomeSources: Schema.NullOr(
    Schema.Struct({
      self: optional(Schema.String),
      spouse: optional(Schema.String),
      dependants: optional(Schema.String),
      page: Schema.NullOr(Page),
    }),
  ),
  contracts: Schema.NullOr(
    Schema.Struct({ text: Schema.NullOr(Schema.String), page: Schema.NullOr(Page) }),
  ),
});
export type DetailReading = typeof DetailReading.Type;

const SECTIONS: ReadonlyArray<{
  readonly kind: Exclude<AffidavitSectionKind, "disputed">;
  readonly rows: ReadonlyArray<readonly [string, AffidavitRowKind]>;
}> = [
  {
    kind: "movable",
    rows: [
      ["cash", "cash"],
      ["deposits", "deposits"],
      ["securities", "securities"],
      ["insurance", "insurance"],
      ["loansGiven", "loansGiven"],
      ["vehicles", "vehicles"],
      ["jewellery", "jewellery"],
      ["other", "otherMovable"],
    ],
  },
  {
    kind: "immovable",
    rows: [
      ["agricultural", "agricultural"],
      ["nonAgricultural", "nonAgricultural"],
      ["commercial", "commercial"],
      ["residential", "residential"],
      ["other", "otherImmovable"],
    ],
  },
  {
    kind: "liabilities",
    rows: [
      ["bankLoans", "bankLoans"],
      ["otherLoans", "otherLoans"],
      ["other", "otherLiabilities"],
    ],
  },
  {
    kind: "governmentDues",
    rows: [
      ["accommodation", "accommodationDues"],
      ["transport", "transportDues"],
      ["incomeTax", "incomeTaxDues"],
      ["gst", "gstDues"],
      ["propertyTax", "propertyTaxDues"],
      ["other", "otherDues"],
    ],
  },
];

const amountOf = (row: Row | null | undefined, holder: AffidavitHolder): number | null => {
  const amounts = row?.[holder];
  if (row === null || row === undefined || amounts === undefined) return 0;
  if (amounts === null || amounts.includes(null)) return null;
  return amounts.reduce<number>((total, amount) => total + (amount ?? 0), 0);
};

const agreedAmount = (values: ReadonlyArray<number | null>): number | null =>
  agreed(
    values,
    (a, b) =>
      a !== null && b !== null && Math.abs(a - b) <= PAISE_ROUNDING && (a === 0) === (b === 0),
    (a, b) => Math.min(a ?? 0, b ?? 0),
  );

type Paged = { readonly page: number | null } | null | undefined;

const isPrinted = (places: ReadonlyArray<Paged>): boolean =>
  places.some((place) => place != null) && places.filter((place) => place == null).length < 2;

const agreedPage = (places: ReadonlyArray<Paged>): number | null => {
  const pages = places.flatMap((place) => place?.page ?? []);
  const shared = new Set(pages.filter((page, index) => pages.indexOf(page) !== index));
  return shared.size === 1 ? [...shared][0]! : null;
};

const agreedText = (
  texts: ReadonlyArray<string | null | undefined>,
  likeness: number,
  longest: number,
): string | null => {
  const text = agreed(
    texts.map((value) => tidy(value ?? "")),
    (a, b) =>
      a !== "" && b !== "" && digitGroups(a) === digitGroups(b) && textSimilarity(a, b) >= likeness,
    (a, b) => (b.length < a.length ? b : a),
  );
  return text === null || text.length > longest || PRIVATE.test(text) ? null : text;
};

const sameUnit = (area: string) =>
  tidy(area)
    .toLowerCase()
    .replace(/sq(?:uare)?[\s.]*(?:ft|feet)\.?/g, "sq ft")
    .replace(/(\d),(?=\d)/g, "$1");

const INHERITED = ["none", "some", "all"] as const;

const agreedProperty = (
  readings: ReadonlyArray<DetailReading>,
  kind: string,
  holder: AffidavitHolder,
): AffidavitCell["property"] => {
  const holdings = readings.map((reading) => reading.propertyNotes?.[kind]?.[holder]);
  const same = <A>(values: ReadonlyArray<A | null | undefined>) =>
    agreed(values, (a, b) => a != null && a === b) ?? null;
  const count = same(holdings.map((holding) => holding?.count));
  const area = agreedText(
    holdings.map((holding) => (holding?.area ? sameUnit(holding.area) : "")),
    SAME_STATEMENT,
    MAX_NOTE_CHARS,
  );
  const inherited =
    INHERITED.find((value) => value === same(holdings.map((holding) => holding?.inherited))) ??
    null;
  return count === null && area === null && inherited === null ? null : { count, area, inherited };
};

const cellsOf = (
  rows: ReadonlyArray<Row | null | undefined>,
  extra: (holder: AffidavitHolder) => Pick<AffidavitCell, "note" | "property"> = () => ({
    note: null,
    property: null,
  }),
): ReadonlyArray<AffidavitCell> =>
  HOLDERS.flatMap((holder) => {
    const rupees = agreedAmount(rows.map((row) => amountOf(row, holder)));
    return rupees === 0 ? [] : [{ holder, rupees, ...extra(holder) }];
  });

const totalOf = (rows: ReadonlyArray<Row | null | undefined>) =>
  isPrinted(rows) ? { page: agreedPage(rows), cells: cellsOf(rows) } : null;

const sectionsOf = (readings: ReadonlyArray<DetailReading>): AffidavitDetails["sections"] => [
  ...SECTIONS.map(({ kind, rows }) => {
    const of = (name: string) => readings.map((reading) => reading[kind][name]);
    return {
      kind,
      rows: rows.flatMap(([name, rowKind]) => {
        if (!isPrinted(of(name))) return [];
        const cells = cellsOf(of(name), (holder) => ({
          note:
            rowKind === "vehicles" || rowKind === "jewellery"
              ? agreedText(
                  readings.map(
                    (reading) =>
                      reading[`${rowKind === "vehicles" ? "vehicle" : "jewellery"}Notes`]?.[holder],
                  ),
                  SAME_NOTE,
                  MAX_NOTE_CHARS,
                )
              : null,
          property: kind === "immovable" ? agreedProperty(readings, name, holder) : null,
        }));
        return [{ kind: rowKind, page: agreedPage(of(name)), cells }];
      }),
      total: totalOf(of("total")),
    };
  }),
  {
    kind: "disputed" as const,
    rows: [],
    total: totalOf(readings.map((reading) => reading.disputed)),
  },
];

const incomeOf = (readings: ReadonlyArray<DetailReading>): AffidavitDetails["income"] => {
  const places = readings.map(({ income }) => income);
  if (!isPrinted(places)) return null;
  const keys = new Set(
    readings.flatMap(
      (reading) => reading.income?.rows.map(({ holder, year }) => `${holder} ${year}`) ?? [],
    ),
  );
  const totals = new Map<string, number | null>();
  for (const key of keys) {
    const rupees = agreed(
      readings.map(
        (reading) =>
          reading.income?.rows.find(({ holder, year }) => `${holder} ${year}` === key)?.rupees ??
          null,
      ),
      (a, b) => a !== null && a === b,
    );
    const shared = key.replace(/^dependant\d*/, "dependants");
    const before = totals.get(shared);
    totals.set(
      shared,
      before === undefined ? rupees : before === null || rupees === null ? null : before + rupees,
    );
  }
  const rows = [...totals].map(([key, rupees]) => {
    const [name, year = ""] = key.split(" ");
    return { holder: HOLDERS.find((holder) => holder === name) ?? "dependants", year, rupees };
  });
  return {
    page: agreedPage(places),
    rows: rows.sort(
      (a, b) =>
        HOLDERS.indexOf(a.holder) - HOLDERS.indexOf(b.holder) || a.year.localeCompare(b.year),
    ),
  };
};

const statementOf = (
  kind: AffidavitStatement["kind"],
  holder: AffidavitHolder | null,
  values: ReadonlyArray<{
    readonly text: string | null | undefined;
    readonly page: number | null;
  } | null>,
): ReadonlyArray<AffidavitStatement> => {
  if (!isPrinted(values)) return [];
  const page = agreedPage(values);
  const texts = values.map((value) =>
    value === null || value.text === null ? null : tidy(value.text ?? ""),
  );
  const nothing = texts.filter((text) => text !== null && NOTHING.test(text)).length;
  if (nothing >= 2) return [{ kind, holder, page, read: true, text: null }];
  const text = agreedText(texts, SAME_STATEMENT, MAX_STATEMENT_CHARS);
  return [{ kind, holder, page, read: text !== null, text }];
};

const statementsOf = (readings: ReadonlyArray<DetailReading>): AffidavitDetails["statements"] => [
  ...(["self", "spouse"] as const).flatMap((holder) =>
    statementOf(
      "profession",
      holder,
      readings.map(
        ({ profession }) => profession && { text: profession[holder], page: profession.page },
      ),
    ),
  ),
  ...(["self", "spouse", "dependants"] as const).flatMap((holder) =>
    statementOf(
      "incomeSources",
      holder,
      readings.map(
        ({ incomeSources }) =>
          incomeSources && { text: incomeSources[holder], page: incomeSources.page },
      ),
    ),
  ),
  ...statementOf(
    "contracts",
    null,
    readings.map(({ contracts }) => contracts),
  ),
];

export const agreeDetails = (readings: ReadonlyArray<DetailReading>): AffidavitDetails => ({
  income: incomeOf(readings),
  sections: sectionsOf(readings),
  statements: statementsOf(readings),
});

export const countUnread = ({ income, sections, statements }: AffidavitDetails): number =>
  (income?.rows.filter(({ rupees }) => rupees === null).length ?? 1) +
  sections
    .flatMap(({ rows, total }) => [...rows, ...(total === null ? [] : [total])])
    .flatMap(({ cells }) => cells)
    .filter(({ rupees }) => rupees === null).length +
  statements.filter(({ read }) => !read).length;
