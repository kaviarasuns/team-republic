import { useAtomValue } from "@effect/atom-react";
import {
  districtAtom,
  featuredParties,
  formatDate,
  formatNumber,
  formatPercent,
  labels,
  type Locale,
  marginPercent,
  OTHER_COLOR,
  partyShort,
} from "@team-republic/client";
import {
  type DistrictElection,
  type DistrictMpSeat,
  type DistrictRecord,
  type DistrictSeat,
  type DistrictSeatToday,
  districtSlug,
  type PartyId,
} from "@team-republic/contracts";
import { createFileRoute, Link } from "@tanstack/react-router";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { type ReactNode, useMemo } from "react";
import { DistrictMap, seatColor } from "../../components/district-map.tsx";
import { CheckedNote, MpAvatar, mpName } from "../../components/mp.tsx";
import { PartyLink } from "../../components/party-link.tsx";
import { ShareBar, ShareKey } from "../../components/share-bar.tsx";
import { Sources } from "../../components/sources.tsx";
import { VacantTag } from "../../components/vacant-tag.tsx";
import { AsyncResultView } from "../../lib/async-result-view.tsx";
import { useLocale } from "../../lib/locale.tsx";
import { displayName } from "../../lib/names.ts";
import { usePageTitle } from "../../lib/page-title.ts";
import { SourceLink } from "../../lib/source-link.tsx";
import { useRetry } from "../../lib/use-retry.ts";

export const Route = createFileRoute("/districts/$district")({
  loader: ({ context, params }) => context.startLoading(districtAtom(params.district)),
  component: DistrictPage,
});

const textLink = "underline decoration-neutral-300 underline-offset-2 hover:decoration-neutral-800";

const heading = "text-lg font-semibold text-neutral-900";

const card = "rounded-xl bg-white shadow-card";

const rule = "[&+&]:border-t [&+&]:border-neutral-100";

function DistrictPage() {
  const slug = districtSlug(Route.useParams().district);
  const { locale } = useLocale();
  const L = labels[locale];
  const atom = useMemo(() => districtAtom(slug), [slug]);
  const result = useAtomValue(atom);
  const name = AsyncResult.isSuccess(result) ? displayName(result.value.name, locale) : null;
  usePageTitle(name === null ? null : L.districtName(name), L.districts);
  return (
    <div>
      <p>
        <Link
          to="/districts"
          className="inline-flex min-h-11 items-center text-sm text-neutral-600 underline underline-offset-2 hover:text-neutral-900"
        >
          ← {L.districts}
        </Link>
      </p>
      {name === null ? <h1 className="sr-only">{L.districts}</h1> : null}
      <AsyncResultView
        result={result}
        retry={useRetry(atom)}
        locale={locale}
        onSuccess={(district) => <District district={district} locale={locale} />}
      />
    </div>
  );
}

function District({ district, locale }: { district: DistrictRecord; locale: Locale }) {
  const L = labels[locale];
  const { name, seats, lokSabhaSeats, elections } = district;
  const other = locale === "ta" ? "en" : "ta";
  const colors = useMemo(
    () => featuredParties(district.partySeatTotals),
    [district.partySeatTotals],
  );
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight wrap-anywhere text-neutral-900">
        {L.districtName(displayName(name, locale))}
      </h1>
      <p lang={other} className="text-neutral-600">
        {name[other]}
      </p>
      <p className="mt-2 text-neutral-800">{L.districtSize(seats.length, lokSabhaSeats.length)}</p>
      <div className="mt-5 grid items-start gap-x-6 gap-y-6 lg:grid-cols-2">
        <DistrictMap seats={seats} colors={colors} locale={locale} />
        <Seats district={district} colors={colors} locale={locale} />
      </div>
      <Mps district={district} locale={locale} />
      <History elections={elections} seats={seats} colors={colors} locale={locale} />
      <AgainstState district={district} locale={locale} />
      <Sources sources={district.sources} locale={locale} />
    </>
  );
}

const cellLink = "min-w-0 rounded-lg px-2 py-2 hover:bg-neutral-100";

function Seats({
  district: { seats, vacancyCheck },
  colors,
  locale,
}: {
  district: DistrictRecord;
  colors: ReadonlyMap<PartyId, string>;
  locale: Locale;
}) {
  const L = labels[locale];
  return (
    <section>
      <h2 className={heading}>{L.districtSeats}</h2>
      <ul className={`mt-2 p-1.5 ${card}`}>
        {seats.map((seat) => (
          <SeatRow key={seat.number} seat={seat} color={seatColor(seat, colors)} locale={locale} />
        ))}
      </ul>
      <div className="mt-2 space-y-1 text-xs text-neutral-600">
        <p>{L.districtSeatsNote}</p>
        {vacancyCheck === null ? null : (
          <p>
            {L.vacantTag}:{" "}
            <SourceLink source={vacancyCheck.source} className={textLink}>
              {L.vacancyChecked(formatDate(vacancyCheck.checkedAt, locale))}
            </SourceLink>
          </p>
        )}
      </div>
    </section>
  );
}

function SeatRow({
  seat: { number, name, reservation, isVacant, lastResult },
  color,
  locale,
}: {
  seat: DistrictSeatToday;
  color: string;
  locale: Locale;
}) {
  const L = labels[locale];
  const title = (
    <span className="flex items-baseline gap-2">
      <span className="w-7 shrink-0 text-xs text-neutral-600 tabular-nums">{number}</span>
      <span className="min-w-0 font-semibold wrap-anywhere text-neutral-900">
        {displayName(name, locale)}
        {reservation === "GEN" ? null : (
          <span
            title={L.reserved[reservation]}
            className="ml-1.5 rounded bg-neutral-100 px-1.5 py-px text-[11px] whitespace-nowrap text-neutral-700"
          >
            {L.reservedShort[reservation]}
          </span>
        )}
      </span>
    </span>
  );
  if (lastResult === null) {
    return (
      <li className={`grid grid-cols-2 text-sm ${rule}`}>
        <span className="px-2 py-2">{title}</span>
        <span className="px-2 py-2 text-neutral-600">{L.noResult}</span>
      </li>
    );
  }
  const { election, winner, constituencyId, margin } = lastResult;
  const winnerName = displayName(winner.name, locale);
  const party = partyShort(winner.party, locale);
  return (
    <li className={`grid grid-cols-2 text-sm ${rule}`}>
      <Link to="/constituencies/$constituencyId" params={{ constituencyId }} className={cellLink}>
        {title}
        {margin === null ? null : (
          <span className="block text-[13px] text-neutral-600 sm:pl-9 tabular-nums">
            {election.kind === "bye" ? `${L.byeElection} ${election.year}: ` : null}
            {L.wonBy(formatNumber(margin, locale))} ({marginPercent(lastResult, locale)})
          </span>
        )}
      </Link>
      <Link
        to="/candidates/$candidateId"
        params={{ candidateId: winner.candidateId }}
        className={cellLink}
      >
        {isVacant ? (
          <>
            <VacantTag locale={locale} />
            <span className="mt-0.5 block text-[13px] wrap-anywhere text-neutral-600">
              {L.wonInYear(election.year, winnerName, party)}
            </span>
          </>
        ) : (
          <>
            <span className="block font-medium wrap-anywhere text-neutral-900">{winnerName}</span>
            <span className="flex items-center gap-1.5 text-[13px] text-neutral-700">
              <Swatch color={color} />
              {party}
            </span>
          </>
        )}
      </Link>
    </li>
  );
}

function Swatch({ color }: { color: string }) {
  return (
    <span
      aria-hidden
      className="size-2.5 shrink-0 rounded-[3px]"
      style={{ backgroundColor: color }}
    />
  );
}

function Mps({
  district: { seats, lokSabhaSeats, mpCheck },
  locale,
}: {
  district: DistrictRecord;
  locale: Locale;
}) {
  const L = labels[locale];
  if (lokSabhaSeats.length === 0) return null;
  return (
    <section className="mt-8">
      <h2 className={heading}>{L.districtMps}</h2>
      <p className="mt-1 max-w-3xl text-sm text-neutral-600">{L.districtMpsNote}</p>
      <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {lokSabhaSeats.map((seat) => (
          <li key={seat.constituency.id}>
            <MpSeatCard seat={seat} seats={seats} locale={locale} />
          </li>
        ))}
      </ul>
      <CheckedNote check={mpCheck} locale={locale} />
    </section>
  );
}

function MpSeatCard({
  seat: { constituency, mp, assemblySeats },
  seats,
  locale,
}: {
  seat: DistrictMpSeat;
  seats: ReadonlyArray<DistrictSeat>;
  locale: Locale;
}) {
  const L = labels[locale];
  return (
    <Link
      to="/mps/$constituencyId"
      params={{ constituencyId: constituency.id }}
      className={`flex h-full gap-3 px-3.5 py-3 text-sm hover:shadow-[0_0_0_1px_rgb(0_0_0/0.2)] ${card}`}
    >
      <MpAvatar mp={mp} size="sm" locale={locale} />
      <span className="min-w-0">
        <span className="block text-xs text-neutral-600">{L.lokSabhaConstituency}</span>
        <span className="block text-base font-semibold wrap-anywhere text-neutral-900">
          {displayName(constituency.name, locale)}
        </span>
        <span className="block wrap-anywhere text-neutral-800">
          {mpName(mp, locale)}
          {mp.status === "sitting" ? ` · ${mp.party ?? L.independent}` : null}
        </span>
        <span className="mt-1.5 block wrap-anywhere text-neutral-600">
          {seats
            .filter(({ number }) => assemblySeats.includes(number))
            .map(({ name }) => displayName(name, locale))
            .join(", ")}
        </span>
      </span>
    </Link>
  );
}

function History({
  elections,
  seats,
  colors,
  locale,
}: {
  elections: ReadonlyArray<DistrictElection>;
  seats: ReadonlyArray<DistrictSeat>;
  colors: ReadonlyMap<PartyId, string>;
  locale: Locale;
}) {
  const L = labels[locale];
  const oldest = elections.at(-1);
  if (oldest === undefined) return null;
  return (
    <section className="mt-8">
      <h2 className={heading}>{L.districtHistory(oldest.election.year)}</h2>
      <p className="mt-1 max-w-3xl text-sm text-neutral-800">{L.districtHistoryNote}</p>
      <ol className="mt-3 grid gap-3 lg:grid-cols-2">
        {elections.map((row) => (
          <li key={row.election.id} className={`px-3.5 py-2 ${card}`}>
            <ElectionCard row={row} seats={seats} colors={colors} locale={locale} />
          </li>
        ))}
      </ol>
      <p className="mt-2 max-w-3xl text-xs text-neutral-600">{L.turnoutNote}</p>
    </section>
  );
}

function ElectionCard({
  row: { election, seatsWithResult, seatsWon, turnout, stateTurnout, closest },
  seats,
  colors,
  locale,
}: {
  row: DistrictElection;
  seats: ReadonlyArray<DistrictSeat>;
  colors: ReadonlyMap<PartyId, string>;
  locale: Locale;
}) {
  const L = labels[locale];
  const missing = seats.length - seatsWithResult;
  const closestSeat = seats.find(({ number }) => number === closest?.number);
  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-lg font-semibold tabular-nums">
          <Link
            to="/elections/$electionId"
            params={{ electionId: election.id }}
            aria-label={L.electionTitle.assembly.general(election.year)}
            className={`flex min-h-11 items-center ${textLink}`}
          >
            {election.year}
          </Link>
        </h3>
        {turnout === null ? null : (
          <p className="text-right text-sm tabular-nums">
            {L.turnout}{" "}
            <span className="font-semibold">{formatPercent(turnout.percent, locale)}</span>
            {stateTurnout === null ? null : (
              <span className="block text-xs text-neutral-600">
                {L.stateFigure(formatPercent(stateTurnout.percent, locale))}
              </span>
            )}
          </p>
        )}
      </div>
      <ul className="flex flex-wrap gap-x-5" aria-label={L.seatsWon}>
        {seatsWon.map(({ party, seats: won }) => (
          <li
            key={party?.id ?? "independents"}
            className="flex min-h-11 items-center gap-2 text-sm"
          >
            <span aria-hidden className="flex flex-wrap gap-0.5">
              {Array.from({ length: won }, (_, index) => (
                <Swatch
                  key={index}
                  color={(party === null ? undefined : colors.get(party.id)) ?? OTHER_COLOR}
                />
              ))}
            </span>
            {party === null ? (
              L.independentShort
            ) : (
              <PartyLink partyId={party.id} className="inline-flex min-h-11 items-center">
                {partyShort(party, locale)}
              </PartyLink>
            )}
            <span className="font-semibold tabular-nums">{formatNumber(won, locale)}</span>
          </li>
        ))}
      </ul>
      {missing === 0 ? null : (
        <p className="text-xs text-neutral-600">
          {L.missingSeats(formatNumber(missing, locale), missing)}
        </p>
      )}
      {closest === null || closest.margin === null || closestSeat === undefined ? null : (
        <Link
          to="/constituencies/$constituencyId"
          params={{ constituencyId: closest.constituencyId }}
          className="-mx-2 mt-1 block min-h-11 rounded-lg px-2 py-1.5 text-sm hover:bg-neutral-100"
        >
          <span className="block text-xs text-neutral-600">{L.closestResult}</span>
          <span className="font-semibold text-neutral-900">
            {displayName(closestSeat.name, locale)}
          </span>
          <span className="block text-[13px] wrap-anywhere text-neutral-700 tabular-nums">
            {displayName(closest.winner.name, locale)} ({partyShort(closest.winner.party, locale)}),{" "}
            {L.wonBy(formatNumber(closest.margin, locale))} ({marginPercent(closest, locale)})
          </span>
        </Link>
      )}
    </>
  );
}

const HERE_COLOR = "bg-neutral-900";

const STATE_COLOR = "bg-neutral-400";

function AgainstState({ district, locale }: { district: DistrictRecord; locale: Locale }) {
  const L = labels[locale];
  const { name, partyShares, seats } = district;
  const latest = district.elections[0];
  if (latest === undefined) return null;
  const here = displayName(name, locale);
  const widest = Math.max(
    ...partyShares.flatMap(({ voteShare, stateVoteShare }) => [voteShare ?? 0, stateVoteShare]),
  );
  const key = (
    <ShareKey
      items={[
        [HERE_COLOR, here],
        [STATE_COLOR, L.wholeStateName],
      ]}
    />
  );
  return (
    <section className="mt-8 max-w-3xl">
      <h2 className={heading}>{L.districtAgainstState}</h2>
      <p className="mt-1 text-sm text-neutral-600">
        {L.districtAgainstStateNote(latest.election.year)}
      </p>
      {latest.turnout === null || latest.stateTurnout === null ? null : (
        <div className={`mt-3 p-3.5 ${card}`}>
          <h3 className="mb-2 text-sm font-semibold">{L.turnout}</h3>
          {key}
          <ul className="mt-2">
            <Compared
              title={latest.election.year}
              here={latest.turnout.percent}
              state={latest.stateTurnout.percent}
              widest={100}
              name={here}
              locale={locale}
            />
          </ul>
        </div>
      )}
      <div className={`mt-3 p-3.5 ${card}`}>
        <h3 className="text-sm font-semibold">{L.voteShare}</h3>
        <p className="mt-0.5 mb-2 text-xs text-neutral-600">{L.districtPartiesNote}</p>
        {key}
        <ul className="mt-2 divide-y divide-neutral-100">
          {partyShares.map((row) => (
            <Compared
              key={row.party.id}
              title={
                <PartyLink
                  partyId={row.party.id}
                  className="inline-flex min-h-11 items-center font-semibold sm:min-h-0"
                >
                  {partyShort(row.party, locale)}
                </PartyLink>
              }
              note={
                row.voteShare === null || row.seatsContested === seats.length
                  ? null
                  : L.contestedHere(
                      formatNumber(row.seatsContested, locale),
                      formatNumber(seats.length, locale),
                    )
              }
              here={row.voteShare}
              state={row.stateVoteShare}
              widest={widest}
              name={here}
              locale={locale}
            />
          ))}
        </ul>
      </div>
      <p className="mt-2 text-xs text-neutral-600">{L.districtShareNote}</p>
    </section>
  );
}

function Compared({
  title,
  note = null,
  here,
  state,
  widest,
  name,
  locale,
}: {
  title: ReactNode;
  note?: string | null;
  here: number | null;
  state: number;
  widest: number;
  name: string;
  locale: Locale;
}) {
  const L = labels[locale];
  return (
    <li className="grid items-center gap-x-4 py-2 sm:grid-cols-[11rem_minmax(0,1fr)]">
      <span className="flex flex-wrap items-center gap-x-3 text-sm sm:block">
        {title}
        {note === null ? null : <span className="block text-xs text-neutral-600">{note}</span>}
      </span>
      <span>
        {here === null ? (
          <span className="block text-sm text-neutral-700">{L.didNotContestHere}</span>
        ) : (
          <ShareBar
            label={name}
            percent={here}
            widest={widest}
            color={HERE_COLOR}
            locale={locale}
          />
        )}
        <ShareBar
          label={L.wholeStateName}
          percent={state}
          widest={widest}
          color={STATE_COLOR}
          locale={locale}
        />
      </span>
    </li>
  );
}
