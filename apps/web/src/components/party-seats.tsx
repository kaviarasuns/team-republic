import { useAtomValue } from "@effect/atom-react";
import {
  FIRST_MAP_YEAR,
  formatNumber,
  labels,
  type Locale,
  partyElectionSeatsAtom,
} from "@team-republic/client";
import type {
  Election,
  ElectionId,
  House,
  PartyByeElection,
  PartyId,
  PartyRepeatWin,
  PartySeat,
} from "@team-republic/contracts";
import { Link } from "@tanstack/react-router";
import { type ReactNode, useId, useMemo, useState } from "react";
import { AsyncResultView } from "../lib/async-result-view.tsx";
import { displayName } from "../lib/names.ts";
import { useElectionTitle } from "../lib/page-title.ts";
import { shareExtremes, shareText } from "../lib/parties.ts";
import { seatPage } from "../lib/seat-page.ts";
import { useRetry } from "../lib/use-retry.ts";

const SHOWN_FIRST = 10;

const HOUSES: ReadonlyArray<House> = ["assembly", "lok_sabha"];

function RowList<A>({
  rows,
  keyOf,
  locale,
  children,
}: {
  rows: ReadonlyArray<A>;
  keyOf: (row: A) => string;
  locale: Locale;
  children: (row: A) => ReactNode;
}) {
  const [showsAll, setShowsAll] = useState(false);
  const shown = showsAll ? rows : rows.slice(0, SHOWN_FIRST);
  return (
    <div className="mt-2 overflow-hidden rounded-xl bg-white shadow-card">
      <ul>
        {shown.map((row) => (
          <li
            key={keyOf(row)}
            className="relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-3.5 py-2 text-sm hover:bg-neutral-50 [&+&]:shadow-[0_-1px_0_rgba(0,0,0,0.07)]"
          >
            {children(row)}
          </li>
        ))}
      </ul>
      {shown.length === rows.length ? null : (
        <button
          type="button"
          onClick={() => setShowsAll(true)}
          className="min-h-11 w-full border-t border-neutral-200 px-3.5 text-left text-sm font-medium text-neutral-800 hover:bg-neutral-50"
        >
          {labels[locale].showAll(formatNumber(rows.length, locale))}
        </button>
      )}
    </div>
  );
}

function SeatLink({
  constituency,
  house,
  locale,
}: {
  constituency: PartySeat["constituency"];
  house: House;
  locale: Locale;
}) {
  return (
    <Link
      to={seatPage(house)}
      params={{ constituencyId: constituency.id }}
      className="font-medium text-neutral-900 after:absolute after:inset-0"
    >
      {displayName(constituency.name, locale)}
    </Link>
  );
}

function SeatRow({
  seat,
  house,
  year,
  isTagged = true,
  locale,
}: {
  seat: PartySeat;
  house: House;
  year?: number;
  isTagged?: boolean;
  locale: Locale;
}) {
  return (
    <>
      <div className="min-w-0 break-words">
        <SeatLink constituency={seat.constituency} house={house} locale={locale} />
        {seat.isWinner && isTagged ? (
          <span className="ml-2 inline-block rounded px-1.5 py-px text-[11px] font-semibold text-neutral-900 shadow-[inset_0_0_0_1px_rgba(0,0,0,0.3)]">
            {labels[locale].winner}
          </span>
        ) : null}
        <span className="block text-neutral-600">
          <Link
            to="/candidates/$candidateId"
            params={{ candidateId: seat.candidateId }}
            className="relative inline-block py-1 underline decoration-neutral-300 underline-offset-2 hover:decoration-neutral-800"
          >
            {displayName(seat.candidateName, locale)}
          </Link>
        </span>
      </div>
      <span className="text-right font-medium text-neutral-900 tabular-nums">
        {shareText(seat.votes, seat.voteShare, locale)}
        {year === undefined ? null : (
          <span className="block text-xs font-normal text-neutral-600">{year}</span>
        )}
      </span>
    </>
  );
}

function SeatList({
  title,
  seats,
  house,
  isTagged = true,
  locale,
}: {
  title: string;
  seats: ReadonlyArray<PartySeat>;
  house: House;
  isTagged?: boolean;
  locale: Locale;
}) {
  if (seats.length === 0) return null;
  return (
    <section className="mt-4 min-w-0">
      <h3 className="text-sm font-semibold text-neutral-700">{title}</h3>
      <RowList rows={seats} keyOf={({ candidateId }) => candidateId} locale={locale}>
        {(seat) => <SeatRow seat={seat} house={house} isTagged={isTagged} locale={locale} />}
      </RowList>
    </section>
  );
}

export function PartyElectionSeats({
  partyId,
  elections,
  selected,
  onSelect,
  locale,
}: {
  partyId: PartyId;
  elections: ReadonlyArray<Election>;
  selected: Election;
  onSelect: (electionId: ElectionId) => void;
  locale: Locale;
}) {
  const L = labels[locale];
  const id = useId();
  const electionTitle = useElectionTitle();
  const atom = useMemo(() => partyElectionSeatsAtom(partyId, selected.id), [partyId, selected.id]);
  return (
    <section className="mt-10">
      <h2 className="text-lg font-semibold text-neutral-900">{L.partySeats}</h2>
      <label htmlFor={id} className="mt-2 block text-sm font-medium text-neutral-700">
        {L.election}
      </label>
      <select
        id={id}
        value={selected.id}
        onChange={(event) => {
          const election = elections.find((row) => row.id === event.target.value);
          if (election !== undefined) onSelect(election.id);
        }}
        className="mt-1 h-11 w-full rounded-lg border border-neutral-300 bg-white px-3 text-base sm:w-auto"
      >
        {elections.map((election) => (
          <option key={election.id} value={election.id}>
            {electionTitle(election)}
          </option>
        ))}
      </select>
      <AsyncResultView
        result={useAtomValue(atom)}
        retry={useRetry(atom)}
        locale={locale}
        onSuccess={({ seats }) => {
          const { house } = selected;
          const won = seats.filter((seat) => seat.isWinner);
          const { all, highest, lowest } = shareExtremes(seats);
          const contested = new Set(seats.map(({ constituency }) => constituency.id)).size;
          return (
            <div key={selected.id}>
              <p className="mt-3 text-sm text-neutral-800" role="status">
                {L.wonOfContested(
                  formatNumber(won.length, locale),
                  formatNumber(contested, locale),
                )}
              </p>
              <div className="grid gap-x-4 md:grid-cols-2">
                <SeatList title={L.highestShares} seats={highest} house={house} locale={locale} />
                <SeatList title={L.lowestShares} seats={lowest} house={house} locale={locale} />
              </div>
              {highest.length === 0 ? null : (
                <SeatList
                  title={L.seatsWon}
                  seats={won}
                  house={house}
                  isTagged={false}
                  locale={locale}
                />
              )}
              <SeatList title={L.everySeatContested} seats={all} house={house} locale={locale} />
            </div>
          );
        }}
      />
    </section>
  );
}

export function RepeatWins({
  wins,
  locale,
}: {
  wins: ReadonlyArray<PartyRepeatWin>;
  locale: Locale;
}) {
  const L = labels[locale];
  if (wins.length === 0) return null;
  return (
    <div className="mt-10">
      {HOUSES.map((house) => {
        const own = wins.filter((win) => win.house === house);
        return own.length === 0 ? null : (
          <section key={house} className="mb-6">
            <h2 className="text-lg font-semibold text-neutral-900">
              {L.wonMostOften[house](FIRST_MAP_YEAR[house])}
            </h2>
            <RowList rows={own} keyOf={({ constituency }) => constituency.id} locale={locale}>
              {({ constituency, years }) => (
                <>
                  <SeatLink constituency={constituency} house={house} locale={locale} />
                  <span className="py-1 text-right text-neutral-700 tabular-nums">
                    {years.join(", ")}
                  </span>
                </>
              )}
            </RowList>
          </section>
        );
      })}
      <p className="-mt-4 text-xs text-neutral-600">{L.wonMostOftenNote}</p>
    </div>
  );
}

export function PartyByeElections({
  seats,
  locale,
}: {
  seats: ReadonlyArray<PartyByeElection>;
  locale: Locale;
}) {
  const L = labels[locale];
  if (seats.length === 0) return null;
  return (
    <section className="mt-10">
      <h2 className="text-lg font-semibold text-neutral-900">{L.partyByeElections}</h2>
      <RowList rows={seats} keyOf={({ candidateId }) => candidateId} locale={locale}>
        {(seat) => (
          <SeatRow
            seat={seat}
            house={seat.election.house}
            year={seat.election.year}
            locale={locale}
          />
        )}
      </RowList>
      <p className="mt-2 text-xs text-neutral-600">{L.partyByeElectionsNote}</p>
    </section>
  );
}
