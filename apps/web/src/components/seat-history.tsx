import { useAtomValue } from "@effect/atom-react";
import {
  assemblySeatHistoryAtom,
  formatNumber,
  labels,
  type Locale,
  partyShort,
} from "@team-republic/client";
import type { ConstituencyId, PastSeatResult } from "@team-republic/contracts";
import { Link } from "@tanstack/react-router";
import { useMemo } from "react";
import { AsyncResultView } from "../lib/async-result-view.tsx";
import { displayName } from "../lib/names.ts";
import { useRetry } from "../lib/use-retry.ts";

const row = "grid grid-cols-[2.5rem_minmax(0,1fr)_auto] items-baseline gap-3 px-3.5 py-2.5 text-sm";

export function SeatHistory({
  constituencyId,
  locale,
  level = 2,
}: {
  constituencyId: ConstituencyId;
  locale: Locale;
  level?: 2 | 3;
}) {
  const L = labels[locale];
  const Heading = level === 3 ? "h3" : "h2";
  const atom = useMemo(() => assemblySeatHistoryAtom(constituencyId), [constituencyId]);
  const result = useAtomValue(atom);
  const retry = useRetry(atom);
  return (
    <AsyncResultView
      result={result}
      retry={retry}
      locale={locale}
      onSuccess={({ elections, byeElectionsSince }) => {
        const oldest = elections.at(-1);
        if (oldest === undefined || elections.length < 2) return null;
        return (
          <section className="mt-8">
            <Heading className="text-sm font-semibold text-neutral-700">{L.seatHistory}</Heading>
            <ul className="mt-2 overflow-hidden rounded-xl bg-white shadow-card">
              {elections.map((entry) => (
                <li key={entry.election.id} className="[&+&]:shadow-[0_-1px_0_rgba(0,0,0,0.07)]">
                  <HistoryRow entry={entry} shown={constituencyId} locale={locale} />
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-neutral-600">
              {L.seatHistoryNote(oldest.election.year, byeElectionsSince)}
            </p>
          </section>
        );
      }}
    />
  );
}

function HistoryRow({
  entry: { election, result },
  shown,
  locale,
}: {
  entry: PastSeatResult;
  shown: ConstituencyId;
  locale: Locale;
}) {
  const L = labels[locale];
  const year = <span className="text-neutral-600 tabular-nums">{election.year}</span>;
  if (result === null) {
    return (
      <p className={row}>
        {year}
        <span className="col-span-2 text-neutral-600">{L.noResultInReport}</span>
      </p>
    );
  }
  const { winner, margin } = result;
  const notes = [
    election.kind === "bye" ? L.byeElection : null,
    margin === null ? null : L.wonBy(formatNumber(margin, locale)),
    result.constituencyId === shown ? L.shownAbove : null,
  ].filter((note) => note !== null);
  const content = (
    <>
      {year}
      <span className="min-w-0 break-words text-neutral-900">
        {winner === null ? L.byeElectionNoWinner : displayName(winner.name, locale)}
        {notes.length === 0 ? null : (
          <span className="block text-xs text-neutral-600">{notes.join(" · ")}</span>
        )}
      </span>
      <span className="font-medium text-neutral-800">
        {winner === null ? null : partyShort(winner.party, locale)}
      </span>
    </>
  );
  return result.constituencyId === shown ? (
    <p className={`${row} bg-neutral-50`}>{content}</p>
  ) : (
    <Link
      to="/constituencies/$constituencyId"
      params={{ constituencyId: result.constituencyId }}
      className={`${row} hover:bg-neutral-50`}
    >
      {content}
    </Link>
  );
}
