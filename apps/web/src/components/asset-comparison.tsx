import {
  type AssetComparison,
  barPercent,
  formatNumber,
  labels,
  type Locale,
  partyShort,
} from "@team-republic/client";
import type { DeclaredTotals, Money, SourceRef } from "@team-republic/contracts";
import { Link } from "@tanstack/react-router";
import type { Ref } from "react";
import { displayName } from "../lib/names.ts";
import { SourceLink } from "../lib/source-link.tsx";

const figureLink =
  "text-neutral-900 underline decoration-neutral-300 underline-offset-2 hover:decoration-neutral-800";

export function AssetComparisonTable({
  comparison,
  locale,
  level,
  ref,
}: {
  comparison: AssetComparison;
  locale: Locale;
  level: 2 | 3;
  ref: Ref<HTMLHeadingElement>;
}) {
  const L = labels[locale];
  const Heading = level === 3 ? "h3" : "h2";
  const { candidates, largestRupees, hasUnreviewed } = comparison;

  return (
    <section className="mt-8">
      <Heading
        ref={ref}
        tabIndex={-1}
        className="scroll-mt-28 text-sm font-semibold text-neutral-700 outline-none"
      >
        {L.compareTitle}
      </Heading>
      <p className="mt-1 text-xs text-neutral-600">
        {L.compareIntro(formatNumber(candidates.length, locale))}
      </p>
      <div className="mt-2 overflow-hidden rounded-xl bg-white shadow-card">
        <table className="w-full table-fixed border-collapse text-left text-sm">
          <thead className="text-xs text-neutral-600">
            <tr>
              <th scope="col" className="px-3.5 pt-3 font-medium">
                {L.assets}
              </th>
              <th scope="col" className="px-3.5 pt-3 font-medium">
                {L.liabilities}
              </th>
            </tr>
          </thead>
          {candidates.map((row) => (
            <tbody key={row.candidateId} className="[&+&]:shadow-[0_-1px_0_rgba(0,0,0,0.07)]">
              <tr>
                <th scope="rowgroup" colSpan={2} className="px-3.5 pt-3 font-normal break-words">
                  <Link
                    to="/candidates/$candidateId"
                    params={{ candidateId: row.candidateId }}
                    className={`font-medium ${figureLink}`}
                  >
                    {displayName(row.name, locale)}
                  </Link>{" "}
                  <span className="text-xs text-neutral-600">{partyShort(row.party, locale)}</span>
                </th>
              </tr>
              <tr className="align-top">
                {(["assets", "liabilities"] as const).map((kind) => (
                  <td key={kind} className="px-3.5 pt-1 pb-3">
                    <Figure
                      money={row.declared?.[kind] ?? null}
                      declared={row.declared}
                      largestRupees={largestRupees}
                      locale={locale}
                    />
                  </td>
                ))}
              </tr>
            </tbody>
          ))}
        </table>
      </div>
      {hasUnreviewed ? (
        <p className="mt-2 px-3.5 text-xs text-neutral-600">{L.affidavitUnreviewed}</p>
      ) : null}
    </section>
  );
}

function Figure({
  money,
  declared,
  largestRupees,
  locale,
}: {
  money: Money | null;
  declared: DeclaredTotals | null;
  largestRupees: number;
  locale: Locale;
}) {
  return (
    <>
      <DeclaredAmount money={money} declared={declared} locale={locale} />
      {declared === null || money === null ? null : (
        <span aria-hidden className="mt-1.5 block h-1 overflow-hidden rounded-full bg-neutral-200">
          <span
            className={`block h-full rounded-full bg-neutral-500 ${money.rupees > 0 ? "min-w-0.5" : ""}`}
            style={{ width: `${barPercent(money.rupees, largestRupees)}%` }}
          />
        </span>
      )}
    </>
  );
}

export function NotRead({ document, locale }: { document: SourceRef; locale: Locale }) {
  return (
    <SourceLink
      source={document}
      className="text-xs text-neutral-500 underline decoration-neutral-300 underline-offset-2 hover:text-neutral-900"
    >
      {labels[locale].notRead}
    </SourceLink>
  );
}

export function DeclaredAmount({
  money,
  declared,
  locale,
}: {
  money: Money | null;
  declared: DeclaredTotals | null;
  locale: Locale;
}) {
  const L = labels[locale];
  if (declared === null) return <span className="text-xs text-neutral-500">{L.noAffidavit}</span>;
  if (money === null) return <NotRead document={declared.document} locale={locale} />;
  return (
    <>
      <SourceLink source={money.source} className={`tabular-nums ${figureLink}`}>
        ₹{formatNumber(money.rupees, locale)}
      </SourceLink>
      {money.source.page === null ? null : (
        <>
          {" "}
          <span className="inline-block text-xs text-neutral-500">
            ({L.page(money.source.page)})
          </span>
        </>
      )}
    </>
  );
}
