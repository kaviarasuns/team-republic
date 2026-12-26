import { useAtomValue } from "@effect/atom-react";
import { formatNumber, labels, type Locale, partiesAtom, partyShort } from "@team-republic/client";
import type { PartyListing } from "@team-republic/contracts";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { PartySymbol } from "../../components/party-symbol.tsx";
import { AsyncResultView } from "../../lib/async-result-view.tsx";
import { useLocale } from "../../lib/locale.tsx";
import { displayName } from "../../lib/names.ts";
import { usePageTitle } from "../../lib/page-title.ts";
import { findParties, hasWonSeat, inListOrder } from "../../lib/parties.ts";
import { useRetry } from "../../lib/use-retry.ts";

export const Route = createFileRoute("/parties/")({
  loader: ({ context }) => context.startLoading(partiesAtom),
  component: PartiesPage,
});

function PartiesPage() {
  const { locale } = useLocale();
  const L = labels[locale];
  usePageTitle(L.parties);
  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">{L.parties}</h1>
      <p className="mt-1 text-sm text-neutral-700">{L.partiesIntro}</p>
      <AsyncResultView
        result={useAtomValue(partiesAtom)}
        retry={useRetry(partiesAtom)}
        locale={locale}
        onSuccess={({ parties }) => <Parties parties={parties} locale={locale} />}
      />
    </div>
  );
}

function Parties({ parties, locale }: { parties: ReadonlyArray<PartyListing>; locale: Locale }) {
  const L = labels[locale];
  const [typed, setTyped] = useState("");
  const query = typed.trim();
  const found = useMemo(
    () => (query === "" ? inListOrder(parties) : findParties(parties, query)),
    [parties, query],
  );
  const won = found.filter(hasWonSeat);
  const others = found.filter((listing) => !hasWonSeat(listing));
  const count = (rows: ReadonlyArray<PartyListing>) => formatNumber(rows.length, locale);
  return (
    <>
      <input
        type="search"
        value={typed}
        onChange={(event) => setTyped(event.target.value)}
        placeholder={L.searchParties}
        aria-label={L.searchParties}
        aria-describedby="party-search-help"
        autoComplete="off"
        spellCheck={false}
        className="mt-4 h-11 w-full rounded-xl bg-white px-3.5 text-base shadow-card outline-none placeholder:text-neutral-500 focus-visible:shadow-[0_0_0_1px_rgb(0_0_0/0.5),0_0_0_4px_rgb(0_0_0/0.06)]"
      />
      <p id="party-search-help" className="mt-2 text-sm text-neutral-600">
        {L.partySearchHelp}
      </p>
      <p
        role="status"
        className={
          query === "" || found.length > 0
            ? "mt-5 text-sm font-semibold text-neutral-700 empty:hidden"
            : "py-8 text-center text-neutral-600"
        }
      >
        {query === ""
          ? null
          : found.length === 0
            ? L.noPartyMatches
            : L.partiesFound(count(found), found.length)}
      </p>
      {query === "" ? (
        <>
          <p className="mt-4 text-sm text-neutral-700">{L.partyOrder}</p>
          <Group title={L.partiesWithSeats(count(won))} parties={won} locale={locale} />
          <Group title={L.partiesWithoutSeats(count(others))} parties={others} locale={locale} />
        </>
      ) : (
        <PartyRows parties={found} locale={locale} />
      )}
      <div className="mt-6 space-y-2 text-sm text-neutral-700">
        <p>
          {L.independentsHaveNoPage}{" "}
          <Link
            to="/candidates"
            className="underline decoration-neutral-400 underline-offset-2 hover:decoration-neutral-800"
          >
            {L.findIndependents}
          </Link>
        </p>
        <p>{L.partySplitNote}</p>
        <p>{L.partySymbolNote}</p>
      </div>
    </>
  );
}

function Group({
  title,
  parties,
  locale,
}: {
  title: string;
  parties: ReadonlyArray<PartyListing>;
  locale: Locale;
}) {
  return parties.length === 0 ? null : (
    <section className="mt-5">
      <h2 className="font-semibold text-neutral-900">{title}</h2>
      <PartyRows parties={parties} locale={locale} />
    </section>
  );
}

function PartyRows({ parties, locale }: { parties: ReadonlyArray<PartyListing>; locale: Locale }) {
  const L = labels[locale];
  if (parties.length === 0) return null;
  return (
    <ul className="mt-2 overflow-hidden rounded-xl bg-white shadow-card">
      {parties.map(({ party, symbol, tallies }) => (
        <li key={party.id} className="[&+&]:shadow-[0_-1px_0_rgba(0,0,0,0.07)]">
          <Link
            to="/parties/$partyId"
            params={{ partyId: party.id }}
            className="grid grid-cols-[minmax(0,1fr)_2.5rem] items-center gap-3 px-3.5 py-2.5 text-sm hover:bg-neutral-50"
          >
            <span className="min-w-0 break-words">
              <span className="font-semibold text-neutral-900">{partyShort(party, locale)}</span>
              {party.abbreviation === null ? null : (
                <span className="block text-neutral-800">{displayName(party.name, locale)}</span>
              )}
              {tallies.length === 0 ? (
                <span className="block text-xs text-neutral-600">{L.onlyByeElections}</span>
              ) : (
                tallies.map(({ house, seatsWon, seatsContested, elections }) => (
                  <span key={house} className="block text-xs text-neutral-600 tabular-nums">
                    {L.partyTally[house](
                      formatNumber(seatsWon, locale),
                      formatNumber(seatsContested, locale),
                      elections,
                    )}
                  </span>
                ))
              )}
            </span>
            <PartySymbol symbol={symbol} locale={locale} className="h-8 w-10" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
