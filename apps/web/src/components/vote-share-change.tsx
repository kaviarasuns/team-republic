import {
  biggestChanges,
  changeColor,
  changeText,
  type ComparedSeat,
  comparedSeats,
  type ComparedYears,
  formatNumber,
  labels,
  type Locale,
  missingChangeText,
  partyResultText,
  partyShort,
  partyText,
} from "@team-republic/client";
import type {
  House,
  Party,
  PartyId,
  SeatVoteShareChange,
  VoteShareChange,
} from "@team-republic/contracts";
import { Link } from "@tanstack/react-router";
import { useId } from "react";
import { displayName } from "../lib/names.ts";
import { seatPage } from "../lib/seat-page.ts";

export type Comparison = NonNullable<VoteShareChange["comparison"]>;

export function PartyPicker({
  parties,
  selected,
  onChange,
  locale,
}: {
  parties: ReadonlyArray<Party>;
  selected: PartyId;
  onChange: (party: PartyId) => void;
  locale: Locale;
}) {
  const id = useId();
  return (
    <div className="mb-3">
      <label htmlFor={id} className="mb-2 block text-sm font-medium text-neutral-700">
        {labels[locale].party}
      </label>
      <select
        id={id}
        value={selected}
        onChange={(event) => onChange(event.target.value as PartyId)}
        className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-base shadow-sm"
      >
        {parties.map((party) => (
          <option key={party.id} value={party.id}>
            {partyText(party, locale)}
          </option>
        ))}
      </select>
    </div>
  );
}

export function ComparisonNote({
  comparison,
  years,
  locale,
}: {
  comparison: Comparison;
  years: ComparedYears;
  locale: Locale;
}) {
  const L = labels[locale];
  const party = partyShort(comparison.party, locale);
  const compared = comparedSeats(comparison.seats).length;
  return (
    <div className="mb-5 space-y-2 text-sm text-neutral-700">
      <p>{L.changeIntro(years.previous, years.current)}</p>
      <p>{L.allianceNote}</p>
      <p role="status" className="font-medium text-neutral-900">
        {compared === 0
          ? L.nothingToCompare(party, years.previous, years.current)
          : L.comparedSeats(party, formatNumber(compared, locale))}
      </p>
    </div>
  );
}

export function SeatChangeCard({
  seat,
  house,
  party,
  years,
  locale,
}: {
  seat: SeatVoteShareChange | null;
  house: House;
  party: Party;
  years: ComparedYears;
  locale: Locale;
}) {
  const L = labels[locale];
  if (seat === null) {
    return (
      <p className="mb-5 rounded-lg border border-dashed border-neutral-300 px-4 py-3 text-sm text-neutral-600">
        {L.pickSeat}
      </p>
    );
  }
  const { constituency } = seat;
  return (
    <section
      aria-live="polite"
      className="mb-5 rounded-lg border border-neutral-200 bg-neutral-50 px-4 py-3"
    >
      <p className="text-xs text-neutral-500">
        {formatNumber(constituency.number, locale)}
        {constituency.reservation !== null ? ` · ${L.reserved[constituency.reservation]}` : ""}
      </p>
      <h2 className="text-lg font-semibold text-neutral-900">
        {displayName(constituency.name, locale)}
      </h2>
      <p className="mt-1 text-sm text-neutral-700">
        {partyText(party, locale)} · {L.voteShare}
      </p>
      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
        <dt className="text-neutral-600">{years.previous}</dt>
        <dd className="tabular-nums text-neutral-900">
          {partyResultText(seat.previous, years.previous, locale)}
        </dd>
        <dt className="text-neutral-600">{years.current}</dt>
        <dd className="tabular-nums text-neutral-900">
          {partyResultText(seat.current, years.current, locale)}
        </dd>
        {seat.change === null ? null : (
          <>
            <dt className="text-neutral-600">{L.change}</dt>
            <dd className="font-medium tabular-nums text-neutral-900">
              {changeText(seat.change, locale)}
            </dd>
          </>
        )}
      </dl>
      {seat.current.status === "no_result" ? null : (
        <Link
          to={seatPage(house)}
          params={{ constituencyId: constituency.id }}
          className="mt-3 inline-block text-sm font-medium text-neutral-900 underline decoration-neutral-400 underline-offset-2 hover:decoration-neutral-900"
        >
          {L.fullResult} →
        </Link>
      )}
    </section>
  );
}

export function SeatChangeSummary({
  seat,
  party,
  years,
  locale,
}: {
  seat: SeatVoteShareChange;
  party: Party;
  years: ComparedYears;
  locale: Locale;
}) {
  const name = partyShort(party, locale);
  if (seat.change === null) {
    return (
      <p className="text-neutral-700">
        {name}: {missingChangeText(seat, years, locale)}
      </p>
    );
  }
  return (
    <>
      <p className="text-neutral-700">
        {name}: {changeText(seat.change, locale)}
      </p>
      <p className="tabular-nums text-neutral-600">
        {years.previous}: {partyResultText(seat.previous, years.previous, locale)} · {years.current}
        : {partyResultText(seat.current, years.current, locale)}
      </p>
    </>
  );
}

function ChangeList({
  title,
  empty,
  seats,
  house,
  years,
  locale,
}: {
  title: string;
  empty: string;
  house: House;
  seats: ReadonlyArray<ComparedSeat>;
  years: ComparedYears;
  locale: Locale;
}) {
  return (
    <section className="mb-5">
      <h2 className="mb-2 text-sm font-medium text-neutral-700">{title}</h2>
      {seats.length === 0 ? (
        <p className="text-sm text-neutral-600">{empty}</p>
      ) : (
        <ol className="divide-y divide-neutral-100 rounded-lg border border-neutral-200">
          {seats.map((seat) => (
            <li key={seat.constituency.id}>
              <Link
                to={seatPage(house)}
                params={{ constituencyId: seat.constituency.id }}
                className="block px-3 py-2 text-sm hover:bg-neutral-50"
              >
                <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <span className="font-medium text-neutral-900 underline decoration-neutral-400 underline-offset-2">
                    {displayName(seat.constituency.name, locale)}
                  </span>
                  <span className="flex shrink-0 items-center gap-2 tabular-nums text-neutral-900">
                    <span
                      aria-hidden="true"
                      className="inline-block size-3.5 rounded-sm"
                      style={{ backgroundColor: changeColor(seat) }}
                    />
                    {changeText(seat.change, locale)}
                  </span>
                </span>
                <span className="mt-0.5 block tabular-nums text-neutral-600">
                  {years.previous}: {partyResultText(seat.previous, years.previous, locale)} ·{" "}
                  {years.current}: {partyResultText(seat.current, years.current, locale)}
                </span>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

export function BiggestChanges({
  comparison,
  years,
  locale,
}: {
  comparison: Comparison;
  years: ComparedYears;
  locale: Locale;
}) {
  const L = labels[locale];
  const { house } = comparison.previousElection;
  const { gains, losses } = biggestChanges(comparison.seats);
  if (gains.length === 0 && losses.length === 0) return null;
  return (
    <>
      <ChangeList
        title={L.biggestGains}
        empty={L.noGains}
        seats={gains}
        house={house}
        years={years}
        locale={locale}
      />
      <ChangeList
        title={L.biggestLosses}
        empty={L.noLosses}
        seats={losses}
        house={house}
        years={years}
        locale={locale}
      />
    </>
  );
}
