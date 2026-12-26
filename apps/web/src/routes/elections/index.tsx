import { useAtomValue } from "@effect/atom-react";
import {
  electionOverviewsAtom,
  formatNumber,
  formatPercent,
  labels,
  type Locale,
  NO_RESULT_COLOR,
  partyShort,
} from "@team-republic/client";
import type { ElectionOverview, House, PartyId } from "@team-republic/contracts";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo } from "react";
import { AsyncResultView } from "../../lib/async-result-view.tsx";
import { historyColors, seatSegments, type SeatSegment } from "../../lib/election-history.ts";
import { useLocale } from "../../lib/locale.tsx";
import { useElectionTitle, usePageTitle } from "../../lib/page-title.ts";
import { useScrollToHash } from "../../lib/scroll-to-hash.ts";
import { useRetry } from "../../lib/use-retry.ts";

export const Route = createFileRoute("/elections/")({
  loader: ({ context }) => context.startLoading(electionOverviewsAtom),
  component: ElectionsPage,
});

const HOUSES: ReadonlyArray<House> = ["assembly", "lok_sabha"];

function ElectionsPage() {
  const { locale } = useLocale();
  const L = labels[locale];
  usePageTitle(L.elections);
  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">{L.elections}</h1>
      <AsyncResultView
        result={useAtomValue(electionOverviewsAtom)}
        retry={useRetry(electionOverviewsAtom)}
        locale={locale}
        onSuccess={({ elections }) => <Elections elections={elections} locale={locale} />}
      />
    </div>
  );
}

function Elections({
  elections,
  locale,
}: {
  elections: ReadonlyArray<ElectionOverview>;
  locale: Locale;
}) {
  const L = labels[locale];
  const colors = useMemo(() => historyColors(elections), [elections]);
  useScrollToHash();
  const oldest = elections.at(-1);
  if (oldest === undefined) {
    return (
      <p className="py-8 text-center text-neutral-600" role="status">
        {L.dataUnavailable}
      </p>
    );
  }
  return (
    <>
      <p className="mt-2 max-w-2xl text-neutral-700">{L.electionsIntro(oldest.election.year)}</p>
      <nav aria-label={L.mapOf} className="mt-4 flex gap-2 lg:hidden">
        {HOUSES.map((house) => (
          <a
            key={house}
            href={`#${house}`}
            className="flex min-h-11 items-center rounded-full bg-white px-4 text-sm font-medium text-neutral-800 shadow-card"
          >
            {L.houses[house]} <span aria-hidden>&nbsp;↓</span>
          </a>
        ))}
      </nav>
      <div className="mt-6 grid items-start gap-x-6 gap-y-10 lg:grid-cols-2">
        {HOUSES.map((house) => (
          <HouseHistory
            key={house}
            house={house}
            elections={elections.filter(({ election }) => election.house === house)}
            colors={colors}
            locale={locale}
          />
        ))}
      </div>
      <p className="mt-6 max-w-2xl text-xs text-neutral-600">
        {L.partyIdentityNote} {L.turnoutNote}
      </p>
    </>
  );
}

function HouseHistory({
  house,
  elections,
  colors,
  locale,
}: {
  house: House;
  elections: ReadonlyArray<ElectionOverview>;
  colors: ReadonlyMap<PartyId, string>;
  locale: Locale;
}) {
  const L = labels[locale];
  const seats = elections[0]?.houseSeats;
  if (seats === undefined) return null;
  return (
    <section id={house} aria-labelledby={`${house}-title`} className="scroll-mt-28 sm:scroll-mt-20">
      <h2 id={`${house}-title`} className="text-lg font-semibold text-neutral-900">
        {L.houses[house]}
      </h2>
      <p className="mt-1 text-sm text-neutral-600 lg:min-h-10">
        {L.seatBars[house](
          formatNumber(seats, locale),
          formatNumber(Math.floor(seats / 2) + 1, locale),
        )}
      </p>
      <ol className="mt-3 overflow-hidden rounded-xl bg-white shadow-card">
        {elections.map((overview) => (
          <li key={overview.election.id} className="[&+&]:shadow-[0_-1px_0_rgba(0,0,0,0.07)]">
            <ElectionRow overview={overview} colors={colors} locale={locale} />
          </li>
        ))}
      </ol>
    </section>
  );
}

const segmentName = ({ party }: SeatSegment, locale: Locale): string => {
  if (party === "others") return labels[locale].others;
  return partyShort(party === "independent" ? null : party, locale);
};

function ElectionRow({
  overview,
  colors,
  locale,
}: {
  overview: ElectionOverview;
  colors: ReadonlyMap<PartyId, string>;
  locale: Locale;
}) {
  const L = labels[locale];
  const electionTitle = useElectionTitle();
  const { election, houseSeats, seatsWithResult, turnout } = overview;
  const segments = seatSegments(overview, colors);
  const missing = houseSeats - seatsWithResult;
  return (
    <Link
      to="/elections/$electionId"
      params={{ electionId: election.id }}
      className="block px-3.5 py-3 hover:bg-neutral-50"
    >
      <span className="flex items-baseline justify-between gap-3">
        <span className="text-lg font-semibold text-neutral-900 tabular-nums">
          <span className="sr-only">{electionTitle(election)}</span>
          <span aria-hidden>{election.year}</span>
        </span>
        {turnout === null ? null : (
          <span className="text-sm text-neutral-600 tabular-nums">
            {L.turnout} {formatPercent(turnout.percent, locale)}
          </span>
        )}
      </span>
      <span aria-hidden className="relative mt-1.5 flex h-5 gap-0.5">
        {segments.map((segment) => (
          <span
            key={segmentName(segment, locale)}
            className="min-w-0.5 basis-0 rounded-[2px]"
            style={{ flexGrow: segment.seats, backgroundColor: segment.color }}
          />
        ))}
        {missing === 0 ? null : (
          <span
            className="min-w-0.5 basis-0 rounded-[2px]"
            style={{ flexGrow: missing, backgroundColor: NO_RESULT_COLOR }}
          />
        )}
        {election.house === "assembly" ? (
          <span className="absolute -inset-y-1 left-1/2 w-0.5 -translate-x-1/2 bg-neutral-900 ring-1 ring-white" />
        ) : null}
      </span>
      <span className="mt-2 flex flex-wrap gap-x-3.5 gap-y-0.5 text-sm text-neutral-800">
        {segments.map((segment) => (
          <span
            key={segmentName(segment, locale)}
            className="inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <span
              aria-hidden
              className="size-2.5 rounded-[3px]"
              style={{ backgroundColor: segment.color }}
            />
            {segmentName(segment, locale)}{" "}
            <span className="font-semibold text-neutral-900 tabular-nums">
              {formatNumber(segment.seats, locale)}
            </span>
          </span>
        ))}
      </span>
      {missing === 0 ? null : (
        <span className="mt-1 block text-xs text-neutral-600">
          {L.missingSeats(formatNumber(missing, locale), missing)}
        </span>
      )}
    </Link>
  );
}
