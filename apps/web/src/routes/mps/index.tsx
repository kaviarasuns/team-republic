import { useAtomValue } from "@effect/atom-react";
import {
  electionMapAtom,
  formatNumber,
  isOnMap,
  labels,
  type Locale,
  lokSabhaElectionsAtom,
  mpsAtom,
  partyShort,
} from "@team-republic/client";
import { isTamil } from "@team-republic/contracts";
import type {
  ConstituencyId,
  ConstituencyOutcome,
  ConstituencySummary,
  ElectionId,
  ElectionMap,
  LocalizedName,
  LokSabhaByeElection,
  LokSabhaElectionList,
  MpList,
  MpSeat,
  SeatHolder,
  UnpublishedByeElection,
} from "@team-republic/contracts";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useMemo, useState } from "react";
import { CheckedNote, MpAvatar, mpName } from "../../components/mp.tsx";
import { ElectionSelect } from "../../components/year-picker.tsx";
import { AsyncResultView } from "../../lib/async-result-view.tsx";
import { useLocale } from "../../lib/locale.tsx";
import { displayName } from "../../lib/names.ts";
import { useElectionTitle, usePageTitle } from "../../lib/page-title.ts";
import { matchesTamil, type Searched } from "../../lib/tamil-search.ts";
import { useRetry } from "../../lib/use-retry.ts";

export interface MpsSearch {
  readonly election?: ElectionId | undefined;
}

export const Route = createFileRoute("/mps/")({
  validateSearch: (search: Record<string, unknown>): MpsSearch =>
    typeof search.election === "string" && search.election !== ""
      ? { election: search.election as ElectionId }
      : {},
  loaderDeps: ({ search }) => ({ election: search.election }),
  loader: ({ context, deps }) =>
    context.startLoading(
      lokSabhaElectionsAtom,
      deps.election === undefined ? mpsAtom : electionMapAtom(deps.election),
    ),
  component: MpsPage,
});

interface SeatRow {
  readonly id: ConstituencyId;
  readonly number: number;
  readonly name: LocalizedName;
  readonly person: string;
  readonly detail: string | null;
  readonly mp: SeatHolder | null;
  readonly party: string | null;
  readonly searchText: string;
  readonly inTamil: Searched;
}

const searchText = (parts: ReadonlyArray<string | null>): string =>
  parts
    .filter((text) => text !== null)
    .join(" ")
    .toLowerCase();

const sittingRow = ({ constituency, mp }: MpSeat, locale: Locale): SeatRow => ({
  id: constituency.id,
  number: constituency.number,
  name: constituency.name,
  person: mpName(mp, locale),
  detail: null,
  mp,
  party: mp.status === "sitting" ? (mp.party ?? labels[locale].independentShort) : null,
  searchText: searchText([
    constituency.name.en,
    constituency.name.ta,
    ...(mp.status === "sitting" ? [mp.name.en, mp.name.ta, mp.party] : []),
  ]),
  inTamil:
    mp.status === "sitting"
      ? {
          english: [mp.name.en],
          tamil: [
            constituency.name.ta,
            mp.name.ta,
            mp.party === null ? labels.ta.independent : null,
          ],
          party: { abbreviation: mp.party, name: null },
        }
      : { english: [], tamil: [constituency.name.ta] },
});

const winnerRow = (
  { constituency, winner, margin }: ConstituencyOutcome,
  locale: Locale,
): SeatRow => ({
  id: constituency.id,
  number: constituency.number,
  name: constituency.name,
  person: winner === null ? "" : displayName(winner.name, locale),
  detail: margin === null ? null : labels[locale].wonBy(formatNumber(margin, locale)),
  mp: null,
  party: winner === null ? null : partyShort(winner.party, locale),
  searchText: searchText([
    constituency.name.en,
    constituency.name.ta,
    ...(winner === null
      ? []
      : [
          winner.name.en,
          winner.name.ta,
          partyShort(winner.party, locale),
          winner.party?.name.en ?? null,
        ]),
  ]),
  inTamil: {
    english: [winner?.name.en ?? null],
    tamil: [
      constituency.name.ta,
      winner?.name.ta ?? null,
      winner !== null && winner.party === null ? labels.ta.independent : null,
    ],
    party: winner?.party
      ? { abbreviation: winner.party.abbreviation, name: winner.party.name.en }
      : null,
  },
});

const seatsByParty = (rows: ReadonlyArray<SeatRow>): ReadonlyArray<readonly [string, number]> => {
  const counts = new Map<string, number>();
  for (const { party } of rows) {
    if (party !== null) counts.set(party, (counts.get(party) ?? 0) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
};

function MpsPage() {
  const { locale } = useLocale();
  const L = labels[locale];
  const search = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const list = useAtomValue(lokSabhaElectionsAtom);
  const retry = useRetry(lokSabhaElectionsAtom);
  const past = AsyncResult.isSuccess(list)
    ? list.value.elections.find(
        ({ id }) => id === search.election && id !== list.value.currentElectionId,
      )
    : undefined;
  const electionTitle = useElectionTitle();
  usePageTitle(L.mps, past === undefined ? null : electionTitle(past));
  return (
    <>
      {AsyncResult.isSuccess(list) ? null : (
        <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">{L.mps}</h1>
      )}
      <AsyncResultView
        result={list}
        retry={retry}
        locale={locale}
        onSuccess={({
          elections,
          currentElectionId,
          byeElections,
          unpublishedByeElections,
        }: LokSabhaElectionList) => {
          const asked = elections.find((election) => election.id === search.election)?.id;
          const shown = asked ?? currentElectionId ?? elections[0]?.id ?? null;
          const mapped = elections.find((election) => election.id === shown && isOnMap(election));
          return (
            <>
              <div className="flex flex-wrap items-end justify-between gap-4">
                <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">{L.mps}</h1>
                <ElectionSelect
                  className=""
                  label={L.lokSabhaYear}
                  elections={elections}
                  selected={shown}
                  onSelect={(id) =>
                    void navigate({
                      search: id === currentElectionId ? {} : { election: id },
                      replace: true,
                    })
                  }
                />
              </div>
              {mapped === undefined ? null : (
                <p className="mt-2 text-sm">
                  <Link
                    to="/map"
                    search={{ election: mapped.id }}
                    className="text-neutral-700 underline decoration-neutral-300 underline-offset-2 hover:decoration-neutral-800"
                  >
                    {L.seeOnMap}
                  </Link>
                </p>
              )}
              {shown === null || shown === currentElectionId ? (
                <SittingMps locale={locale} />
              ) : (
                <PastWinners
                  id={shown}
                  byeElections={byeElections.filter((entry) => entry.termElectionId === shown)}
                  unpublished={unpublishedByeElections.filter(
                    (entry) => entry.termElectionId === shown,
                  )}
                  locale={locale}
                />
              )}
            </>
          );
        }}
      />
    </>
  );
}

function SittingMps({ locale }: { locale: Locale }) {
  const L = labels[locale];
  return (
    <>
      <p className="mt-1 text-sm text-neutral-600">{L.mpsIntro}</p>
      <AsyncResultView
        result={useAtomValue(mpsAtom)}
        retry={useRetry(mpsAtom)}
        locale={locale}
        onSuccess={(data: MpList) => (
          <>
            <CheckedNote check={data.check} locale={locale} />
            <SeatDirectory
              rows={data.seats.map((seat) => sittingRow(seat, locale))}
              searchLabel={L.searchMps}
              nothingFound={L.noMpMatches}
              locale={locale}
            />
          </>
        )}
      />
    </>
  );
}

function PastWinners({
  id,
  byeElections,
  unpublished,
  locale,
}: {
  id: ElectionId;
  byeElections: ReadonlyArray<LokSabhaByeElection>;
  unpublished: ReadonlyArray<UnpublishedByeElection>;
  locale: Locale;
}) {
  const L = labels[locale];
  const atom = useMemo(() => electionMapAtom(id), [id]);
  return (
    <AsyncResultView
      result={useAtomValue(atom)}
      retry={useRetry(atom)}
      locale={locale}
      onSuccess={(data: ElectionMap) => {
        const rows = data.constituencies.map((seat) => winnerRow(seat, locale));
        return (
          <>
            <p className="mt-1 text-sm text-neutral-600">
              {L.pastWinnersIntro(data.election.year)}
            </p>
            <p className="mt-2 text-sm text-neutral-900 tabular-nums">
              {seatsByParty(rows)
                .map(([party, seats]) => `${party} ${formatNumber(seats, locale)}`)
                .join(" · ")}
            </p>
            <TermByeElections
              byeElections={byeElections}
              unpublished={unpublished.flatMap((entry) => {
                const seat = data.constituencies.find(
                  ({ constituency }) => constituency.number === entry.constituencyNumber,
                )?.constituency;
                return seat === undefined ? [] : [{ ...entry, seat }];
              })}
              locale={locale}
            />
            <SeatDirectory
              rows={rows}
              searchLabel={L.searchWinners}
              nothingFound={L.noWinnerMatches}
              locale={locale}
            />
          </>
        );
      }}
    />
  );
}

function TermByeElections({
  byeElections,
  unpublished,
  locale,
}: {
  byeElections: ReadonlyArray<LokSabhaByeElection>;
  unpublished: ReadonlyArray<UnpublishedByeElection & { readonly seat: ConstituencySummary }>;
  locale: Locale;
}) {
  const L = labels[locale];
  if (byeElections.length + unpublished.length === 0) return null;
  const link =
    "font-medium text-neutral-900 underline decoration-neutral-300 underline-offset-2 hover:decoration-neutral-800";
  return (
    <section className="mt-4 rounded-xl bg-white px-3.5 py-3 text-sm text-neutral-700 shadow-card">
      <h2 className="font-semibold">{L.byeElectionsInTerm}</h2>
      <ul className="mt-1.5 space-y-1">
        {byeElections.map(({ election, constituencyId, constituency, winner }) => (
          <li key={election.id}>
            <Link to="/mps/$constituencyId" params={{ constituencyId }} className={link}>
              {displayName(constituency.name, locale)}
            </Link>
            , {election.year}: {displayName(winner.name, locale)} (
            {partyShort(winner.party, locale)})
          </li>
        ))}
        {unpublished.map(({ seat, member }) => (
          <li key={seat.id}>
            <Link to="/mps/$constituencyId" params={{ constituencyId: seat.id }} className={link}>
              {displayName(seat.name, locale)}
            </Link>
            : {member} ({L.noPublishedResult})
          </li>
        ))}
      </ul>
    </section>
  );
}

function SeatDirectory({
  rows,
  searchLabel,
  nothingFound,
  locale,
}: {
  rows: ReadonlyArray<SeatRow>;
  searchLabel: string;
  nothingFound: string;
  locale: Locale;
}) {
  const [query, setQuery] = useState("");
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = rows.filter((row) =>
    isTamil(query)
      ? matchesTamil(query, row.inTamil)
      : words.every((word) => row.searchText.includes(word)),
  );
  return (
    <>
      <input
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder={searchLabel}
        aria-label={searchLabel}
        autoComplete="off"
        spellCheck={false}
        className="mt-4 h-11 w-full rounded-xl bg-white px-3.5 text-base shadow-card outline-none placeholder:text-neutral-500 focus-visible:shadow-[0_0_0_1px_rgb(0_0_0/0.5),0_0_0_4px_rgb(0_0_0/0.06)] sm:h-10 sm:text-sm"
      />
      {shown.length === 0 ? (
        <p className="py-8 text-center text-neutral-600" role="status">
          {nothingFound}
        </p>
      ) : (
        <ul className="mt-4 overflow-hidden rounded-xl bg-white shadow-card">
          {shown.map((row) => (
            <li key={row.id} className="[&+&]:shadow-[0_-1px_0_rgba(0,0,0,0.07)]">
              <Link
                to="/mps/$constituencyId"
                params={{ constituencyId: row.id }}
                className={`grid ${row.mp === null ? "grid-cols-[1.5rem_minmax(0,1fr)_auto]" : "grid-cols-[1.5rem_2rem_minmax(0,1fr)_auto]"} items-baseline gap-3 px-3.5 py-2.5 hover:bg-neutral-50`}
              >
                <span className="text-right text-xs text-neutral-500 tabular-nums">
                  {formatNumber(row.number, locale)}
                </span>
                {row.mp === null ? null : (
                  <span className="self-center">
                    <MpAvatar mp={row.mp} size="sm" locale={locale} />
                  </span>
                )}
                <span className="min-w-0">
                  <span className="block font-medium break-words text-neutral-900">
                    {displayName(row.name, locale)}
                  </span>
                  <span className="block text-sm break-words text-neutral-700">{row.person}</span>
                  {row.detail === null ? null : (
                    <span className="block text-xs text-neutral-600 tabular-nums">
                      {row.detail}
                    </span>
                  )}
                </span>
                {row.party === null ? null : (
                  <span className="text-sm font-medium text-neutral-800">{row.party}</span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
