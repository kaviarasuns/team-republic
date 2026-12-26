import { useAtomValue } from "@effect/atom-react";
import { formatNumber, labels, type Locale, partyAtom, partyShort } from "@team-republic/client";
import type { ElectionId, PartyId, PartyRecord } from "@team-republic/contracts";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useMemo } from "react";
import { PartyElections } from "../../components/party-elections.tsx";
import {
  PartyByeElections,
  PartyElectionSeats,
  RepeatWins,
} from "../../components/party-seats.tsx";
import { PartySymbol } from "../../components/party-symbol.tsx";
import { AsyncResultView } from "../../lib/async-result-view.tsx";
import { useLocale } from "../../lib/locale.tsx";
import { displayName } from "../../lib/names.ts";
import { usePageTitle } from "../../lib/page-title.ts";
import { axisTop, newestFirst } from "../../lib/parties.ts";
import { useRetry } from "../../lib/use-retry.ts";

export interface PartySearch {
  readonly election?: ElectionId | undefined;
}

export const Route = createFileRoute("/parties/$partyId")({
  validateSearch: (search: Record<string, unknown>): PartySearch =>
    typeof search.election === "string" && search.election !== ""
      ? { election: search.election as ElectionId }
      : {},
  loader: ({ context, params }) => context.startLoading(partyAtom(params.partyId as PartyId)),
  component: PartyPage,
});

function PartyPage() {
  const { partyId } = Route.useParams();
  const { locale } = useLocale();
  const L = labels[locale];
  const atom = useMemo(() => partyAtom(partyId as PartyId), [partyId]);
  const result = useAtomValue(atom);
  const party = AsyncResult.isSuccess(result) ? result.value.party : null;
  usePageTitle(party === null ? null : partyShort(party, locale), L.parties);
  return (
    <div>
      {party === null ? <h1 className="sr-only">{L.parties}</h1> : null}
      <AsyncResultView
        result={result}
        retry={useRetry(atom)}
        locale={locale}
        onSuccess={(record) => <Party key={record.party.id} record={record} locale={locale} />}
      />
      <p className="mt-8">
        <Link
          to="/parties"
          className="inline-flex min-h-11 items-center text-sm text-neutral-600 underline hover:text-neutral-900"
        >
          ← {L.seeAllParties}
        </Link>
      </p>
    </div>
  );
}

function Party({ record, locale }: { record: PartyRecord; locale: Locale }) {
  const L = labels[locale];
  const { election: chosen } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const { party, otherAbbreviations, symbol, tallies, elections, byeElections } = record;
  const contested = newestFirst(elections)
    .filter(({ result }) => result !== null)
    .map(({ election }) => election);
  const selected = contested.find(({ id }) => id === chosen) ?? contested[0];
  const top = axisTop(elections);
  return (
    <>
      <header className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight break-words text-neutral-900">
            {displayName(party.name, locale)}
          </h1>
          {party.abbreviation === null ? null : (
            <p className="mt-1 font-medium text-neutral-700">{party.abbreviation}</p>
          )}
          {otherAbbreviations.length === 0 ? null : (
            <p className="mt-1 text-sm text-neutral-600">
              {L.alsoPrintedAs(otherAbbreviations.join(", "))}
            </p>
          )}
        </div>
        {symbol === null ? null : (
          <div className="w-24 shrink-0 text-center text-xs text-neutral-600">
            <PartySymbol symbol={symbol} locale={locale} className="mx-auto mb-1 h-12 w-14" />
            {L.symbolIn(symbol.year, symbol.name)}
          </div>
        )}
      </header>
      {tallies.length === 0 ? (
        <p className="mt-4 text-sm text-neutral-700">{L.onlyByeElections}</p>
      ) : (
        <dl
          className={`mt-5 grid gap-px overflow-hidden rounded-xl bg-black/[0.07] shadow-card ${tallies.length > 1 ? "grid-cols-2" : ""}`}
        >
          {tallies.map((tally) => (
            <div key={tally.house} className="min-w-0 bg-white px-3.5 py-3">
              <dt className="text-xs text-neutral-600">
                {L.houses[tally.house]} · {L.seatsWon}
              </dt>
              <dd className="mt-0.5 text-2xl font-semibold tabular-nums">
                {formatNumber(tally.seatsWon, locale)}
              </dd>
              <dd className="text-xs text-neutral-600 tabular-nums">
                {L.ofContested(formatNumber(tally.seatsContested, locale))}
              </dd>
              <dd className="text-xs text-neutral-600 tabular-nums">
                {L.electionsContested(tally.elections, tally.firstYear, tally.lastYear)}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {tallies.map(({ house }) => (
        <PartyElections
          key={house}
          title={L.houseElections[house]}
          elections={elections.filter(({ election }) => election.house === house)}
          top={top}
          locale={locale}
        />
      ))}
      <section className="mt-8 max-w-2xl space-y-2 text-sm text-neutral-700">
        <h2 className="font-semibold text-neutral-900">{L.aboutFigures}</h2>
        {tallies.length === 0 ? null : (
          <>
            <p>{L.partyAllianceNote}</p>
            <p>
              {L.partyShareNote} {L.partyGeneralOnly}
            </p>
          </>
        )}
        <p>{L.partySplitNote}</p>
      </section>
      {selected === undefined ? null : (
        <PartyElectionSeats
          partyId={party.id}
          elections={contested}
          selected={selected}
          onSelect={(election) =>
            void navigate({ search: { election }, replace: true, resetScroll: false })
          }
          locale={locale}
        />
      )}
      <RepeatWins wins={record.repeatWins} locale={locale} />
      <PartyByeElections seats={byeElections} locale={locale} />
    </>
  );
}
