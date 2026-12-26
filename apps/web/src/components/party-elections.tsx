import { formatNumber, labels, type Locale } from "@team-republic/client";
import type { Election, PartyElectionResult } from "@team-republic/contracts";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { highestShare, missingSeats, newestFirst, shareText } from "../lib/parties.ts";
import { SourceLink } from "../lib/source-link.tsx";

const quietLink =
  "underline decoration-neutral-300 underline-offset-2 hover:decoration-neutral-800";

function ElectionLink({ election, children }: { election: Election; children: ReactNode }) {
  const className = `flex min-h-11 items-center ${quietLink}`;
  return election.house === "lok_sabha" ? (
    <Link to="/mps" search={{ election: election.id }} className={className}>
      {children}
    </Link>
  ) : (
    <Link to="/" search={{ election: election.id }} className={className}>
      {children}
    </Link>
  );
}

const axisText = (value: number, locale: Locale) =>
  `${new Intl.NumberFormat(locale === "ta" ? "ta-IN" : "en-IN", { maximumFractionDigits: 2 }).format(value)}%`;

function ShareChart({
  elections,
  top,
  locale,
}: {
  elections: ReadonlyArray<PartyElectionResult>;
  top: number;
  locale: Locale;
}) {
  const highest = highestShare(elections);
  const columns = { gridTemplateColumns: `repeat(${elections.length}, minmax(0, 3rem))` };
  return (
    <div
      aria-hidden
      className="grid grid-cols-[2.25rem_minmax(0,1fr)] gap-y-1 pt-5 text-[11px] text-neutral-600 tabular-nums"
    >
      <div className="relative">
        {[0, top / 2, top].map((value) => (
          <span
            key={value}
            className="absolute right-1.5 translate-y-1/2 leading-none"
            style={{ bottom: `${(value / top) * 100}%` }}
          >
            {axisText(value, locale)}
          </span>
        ))}
      </div>
      <div className="relative h-36">
        {[0, 50, 100].map((bottom) => (
          <span
            key={bottom}
            className={`absolute inset-x-0 border-t ${bottom === 0 ? "border-neutral-400" : "border-neutral-200"}`}
            style={{ bottom: `${bottom}%` }}
          />
        ))}
        <div className="relative grid h-full items-end" style={columns}>
          {elections.map(({ election, result }) =>
            result === null ? (
              <span key={election.id} className="pb-0.5 text-center text-neutral-500">
                –
              </span>
            ) : (
              <span
                key={election.id}
                title={`${election.year}: ${shareText(result.votes, result.voteShare, locale)}`}
                className="flex h-full flex-col items-center justify-end"
              >
                {election === highest ? (
                  <span className="mb-0.5 leading-none font-semibold whitespace-nowrap text-neutral-900">
                    {shareText(result.votes, result.voteShare, locale)}
                  </span>
                ) : null}
                <span
                  className="min-h-0.5 w-[calc(100%-2px)] max-w-6 shrink-0 rounded-t bg-neutral-700"
                  style={{ height: `${(result.voteShare / top) * 100}%` }}
                />
              </span>
            ),
          )}
        </div>
      </div>
      <div className="col-start-2 grid text-center" style={columns}>
        {elections.map(({ election }) => (
          <span key={election.id}>
            <span className="sm:hidden">{String(election.year).slice(2)}</span>
            <span className="max-sm:hidden">{election.year}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

const headCell = "px-1 sm:px-2 py-2 text-xs leading-snug font-normal text-neutral-600";
const cell = "px-1 sm:px-2 py-1.5 text-right tabular-nums";
const detail = "block text-xs text-neutral-600";

function ResultsTable({
  elections,
  title,
  locale,
}: {
  elections: ReadonlyArray<PartyElectionResult>;
  title: string;
  locale: Locale;
}) {
  const L = labels[locale];
  return (
    <table className="w-full text-sm">
      <caption className="sr-only">{title}</caption>
      <thead>
        <tr className="text-right align-bottom">
          <th scope="col" className={`${headCell} pl-3 sm:pl-3.5 text-left`}>
            {L.election}
          </th>
          <th scope="col" className={headCell}>
            {L.wonPerContested}
          </th>
          <th scope="col" className={headCell}>
            {L.votesAndShare}
          </th>
          <th scope="col" className={`${headCell} pr-3 sm:pr-3.5`}>
            {L.shareWhereContested}
          </th>
        </tr>
      </thead>
      <tbody>
        {newestFirst(elections).map(({ election, result, source }) => (
          <tr key={election.id} className="border-t border-neutral-100">
            <th scope="row" className="pl-3 sm:pl-3.5 text-left font-medium tabular-nums">
              <ElectionLink election={election}>{election.year}</ElectionLink>
            </th>
            {result === null ? (
              <td colSpan={3} className="px-2 pr-3 sm:pr-3.5 text-right text-neutral-600">
                {L.noCandidates}
              </td>
            ) : (
              <>
                <td className={`${cell} whitespace-nowrap`}>
                  <span className="font-semibold">{formatNumber(result.seatsWon, locale)}</span>
                  {" / "}
                  {formatNumber(result.seatsContested, locale)}
                </td>
                <td className={cell}>
                  <span className="font-semibold">
                    {shareText(result.votes, result.voteShare, locale)}
                  </span>
                  <SourceLink source={source} className={`-mb-1 py-1 ${detail} ${quietLink}`}>
                    {formatNumber(result.votes, locale)}
                  </SourceLink>
                </td>
                <td className={`${cell} pr-3 sm:pr-3.5`}>
                  {shareText(result.votes, result.contestedVoteShare, locale)}
                </td>
              </>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function PartyElections({
  title,
  elections,
  top,
  locale,
}: {
  title: string;
  elections: ReadonlyArray<PartyElectionResult>;
  top: number;
  locale: Locale;
}) {
  const L = labels[locale];
  const incomplete = elections.filter((row) => row.result !== null && missingSeats(row) > 0);
  return (
    <section className="mt-8">
      <h2 className="text-lg font-semibold text-neutral-900">{title}</h2>
      <div className="mt-2 rounded-xl bg-white shadow-card">
        {elections.length < 2 ? null : (
          <div className="border-b border-neutral-100 px-3.5 pt-3 pb-3">
            <p className="text-sm text-neutral-700">{L.shareOfState}</p>
            <ShareChart elections={elections} top={top} locale={locale} />
            {elections.some(({ result }) => result === null) ? (
              <p className="mt-2 text-xs text-neutral-600">{L.noCandidatesMark}</p>
            ) : null}
          </div>
        )}
        <ResultsTable elections={elections} title={title} locale={locale} />
      </div>
      {incomplete.map((row) => (
        <p key={row.election.id} className="mt-2 text-xs text-neutral-600">
          {L.partyMissingSeats(row.election.year, formatNumber(missingSeats(row), locale))}
        </p>
      ))}
    </section>
  );
}
