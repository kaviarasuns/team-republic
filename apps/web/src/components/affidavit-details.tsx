import {
  atPage,
  cellNote,
  detailLabels,
  formatNumber,
  labels,
  type Locale,
  sectionSummary,
  sumCells,
  summaryDiffers,
} from "@team-republic/client";
import type {
  AffidavitCell,
  AffidavitDetails as Details,
  AffidavitSection,
  AffidavitStatement,
  SourceRef,
} from "@team-republic/contracts";
import { Fragment, type ReactNode } from "react";
import { SourceLink } from "../lib/source-link.tsx";

const rupeesText = (rupees: number, locale: Locale) => `₹${formatNumber(rupees, locale)}`;

function Panel({
  title,
  value,
  children,
}: {
  title: string;
  value: string | null;
  children: ReactNode;
}) {
  return (
    <details className="group border-t border-neutral-200">
      <summary className="flex cursor-pointer list-none items-baseline justify-between gap-3 py-2.5 [&::-webkit-details-marker]:hidden">
        <span className="font-medium text-neutral-900">
          <span
            aria-hidden
            className="mr-1.5 inline-block text-neutral-500 transition-transform group-open:rotate-90 motion-reduce:transition-none"
          >
            ›
          </span>
          {title}
        </span>
        {value === null ? null : (
          <span className="shrink-0 text-right tabular-nums text-neutral-800">{value}</span>
        )}
      </summary>
      <div className="pb-4 pl-4">{children}</div>
    </details>
  );
}

export function PageLink({
  document,
  page,
  locale,
}: {
  document: SourceRef;
  page: number | null;
  locale: Locale;
}) {
  if (page === null) return null;
  return (
    <SourceLink
      source={atPage(document, page)}
      className="whitespace-nowrap text-xs text-neutral-600 underline decoration-neutral-400 underline-offset-2 hover:text-neutral-900"
    >
      {labels[locale].page(page)}
    </SourceLink>
  );
}

function Cells({ cells, locale }: { cells: ReadonlyArray<AffidavitCell>; locale: Locale }) {
  const L = detailLabels[locale];
  return (
    <ul className="mt-0.5 space-y-0.5 text-neutral-600">
      {cells.map((cell) => {
        const note = cellNote(cell, locale);
        return (
          <li key={cell.holder} className="flex items-baseline justify-between gap-3">
            <span className="min-w-0">
              {L.holder[cell.holder]}
              {note === null ? null : <span className="block text-xs">{note}</span>}
            </span>
            <span className={cell.rupees === null ? "max-w-40 text-right text-xs" : "tabular-nums"}>
              {cell.rupees === null ? L.unread : rupeesText(cell.rupees, locale)}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function SectionPanel({
  section,
  document,
  locale,
}: {
  section: AffidavitSection;
  document: SourceRef;
  locale: Locale;
}) {
  const L = detailLabels[locale];
  const { total, partsDiffer } = sectionSummary(section);
  const declared = section.rows.filter(({ cells }) => cells.length > 0);
  const nil = section.rows.filter(({ cells }) => cells.length === 0);
  const title = L.section[section.kind];
  const value = total === null ? null : total === 0 ? L.nothingDeclared : rupeesText(total, locale);

  if (section.rows.length === 0 && section.total === null) return null;
  return (
    <Panel title={title} value={value}>
      <ul className="space-y-3">
        {declared.map(({ kind, page, cells }) => {
          const sum = sumCells(cells);
          return (
            <li key={kind}>
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-neutral-900">
                  {L.row[kind]} <PageLink document={document} page={page} locale={locale} />
                </span>
                {cells.length > 1 && sum !== null ? (
                  <span className="tabular-nums text-neutral-900">{rupeesText(sum, locale)}</span>
                ) : null}
              </div>
              <Cells cells={cells} locale={locale} />
            </li>
          );
        })}
        {section.total !== null && section.total.cells.length > 0 ? (
          <li className="border-t border-neutral-200 pt-2">
            <span className="font-medium text-neutral-900">
              {L.printedTotal}{" "}
              <PageLink document={document} page={section.total.page} locale={locale} />
            </span>
            <Cells cells={section.total.cells} locale={locale} />
          </li>
        ) : null}
      </ul>
      {section.total !== null && declared.length === 0 && section.total.cells.length === 0 ? (
        <PageLink document={document} page={section.total.page} locale={locale} />
      ) : null}
      {partsDiffer ? <p className="mt-2 text-xs text-neutral-600">{L.partsDiffer}</p> : null}
      {nil.length > 0 ? (
        <p className="mt-3 text-xs text-neutral-600">
          {L.nil}{" "}
          {nil.map(({ kind, page }, index) => (
            <Fragment key={kind}>
              {index === 0 ? null : ", "}
              {L.row[kind]} <PageLink document={document} page={page} locale={locale} />
            </Fragment>
          ))}
        </p>
      ) : null}
    </Panel>
  );
}

export function IncomeTables({
  rows,
  locale,
}: {
  rows: NonNullable<Details["income"]>["rows"];
  locale: Locale;
}) {
  const L = detailLabels[locale];
  const holders = [...new Set(rows.map(({ holder }) => holder))];
  return holders.map((holder) => (
    <table key={holder} className="w-full border-collapse">
      <caption className="pb-1 text-left text-neutral-900">{L.holder[holder]}</caption>
      <tbody>
        {rows
          .filter((row) => row.holder === holder)
          .map(({ year, rupees }) => (
            <tr key={year} className="border-t border-neutral-100 text-neutral-700">
              <th scope="row" className="py-1 pr-3 text-left font-normal whitespace-nowrap">
                {year}
              </th>
              <td className="py-1 text-right tabular-nums">
                {rupees === null ? L.unread : rupeesText(rupees, locale)}
              </td>
            </tr>
          ))}
      </tbody>
    </table>
  ));
}

function IncomePanel({
  income,
  document,
  locale,
}: {
  income: NonNullable<Details["income"]>;
  document: SourceRef;
  locale: Locale;
}) {
  const L = detailLabels[locale];
  return (
    <Panel title={L.income} value={income.rows.length === 0 ? L.nothingDeclared : null}>
      <p className="text-xs text-neutral-600">
        {L.incomeNote} <PageLink document={document} page={income.page} locale={locale} />
      </p>
      <div className="mt-2 grid gap-4 sm:grid-cols-2">
        <IncomeTables rows={income.rows} locale={locale} />
      </div>
    </Panel>
  );
}

export const statementsOf = (
  statements: ReadonlyArray<AffidavitStatement>,
  kind: AffidavitStatement["kind"],
) => {
  const own = statements.filter((statement) => statement.kind === kind);
  return { first: own[0], said: own.filter(({ read, text }) => !read || text !== null) };
};

export function StatementList({
  said,
  locale,
}: {
  said: ReadonlyArray<AffidavitStatement>;
  locale: Locale;
}) {
  const L = detailLabels[locale];
  return (
    <ul className="space-y-1 text-neutral-700">
      {said.map(({ holder, kind, read, text }) => (
        <li key={holder ?? kind}>
          {holder === null ? null : <span className="text-neutral-900">{L.holder[holder]}: </span>}
          {read ? text : L.unread}
        </li>
      ))}
    </ul>
  );
}

function StatementsPanel({
  statements,
  kind,
  document,
  locale,
}: {
  statements: ReadonlyArray<AffidavitStatement>;
  kind: AffidavitStatement["kind"];
  document: SourceRef;
  locale: Locale;
}) {
  const L = detailLabels[locale];
  const { first, said } = statementsOf(statements, kind);
  if (first === undefined) return null;
  return (
    <Panel title={L.statement[kind]} value={said.length === 0 ? L.nothingDeclared : null}>
      <StatementList said={said} locale={locale} />
      <p className="mt-1">
        <PageLink document={document} page={first.page} locale={locale} />
      </p>
    </Panel>
  );
}

export function AffidavitDetails({
  details,
  summary,
  document,
  locale,
}: {
  details: Details;
  summary: Parameters<typeof summaryDiffers>[1];
  document: SourceRef;
  locale: Locale;
}) {
  const L = detailLabels[locale];
  return (
    <section className="mt-6 border-b border-neutral-200">
      <h4 className="font-medium text-neutral-900">{L.title}</h4>
      <p className="mt-1 mb-3 text-xs text-neutral-500">
        {labels[locale].affidavitUnreviewed} {L.show}
      </p>
      {summaryDiffers(details, summary) ? (
        <p className="mb-3 text-xs text-neutral-700">{L.summaryDiffers}</p>
      ) : null}
      {details.sections.map((section) => (
        <SectionPanel key={section.kind} section={section} document={document} locale={locale} />
      ))}
      {details.income === null ? null : (
        <IncomePanel income={details.income} document={document} locale={locale} />
      )}
      {(["profession", "incomeSources", "contracts"] as const).map((kind) => (
        <StatementsPanel
          key={kind}
          kind={kind}
          statements={details.statements}
          document={document}
          locale={locale}
        />
      ))}
    </section>
  );
}
