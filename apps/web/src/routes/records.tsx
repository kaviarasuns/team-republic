import { useAtomValue } from "@effect/atom-react";
import { formatNumber, labels, type Locale, partyShort, recordsAtom } from "@team-republic/client";
import type {
  ConstituencySummary,
  Election,
  ElectionRecords,
  House,
  RecordFigures,
  RecordSeat,
  SeatParties,
  SeatRecord,
  SourceRef,
} from "@team-republic/contracts";
import { createFileRoute, Link, useLocation } from "@tanstack/react-router";
import { type ReactNode, useEffect, useMemo } from "react";
import { ShareText } from "../components/share-text.tsx";
import { AsyncResultView } from "../lib/async-result-view.tsx";
import { useLocale } from "../lib/locale.tsx";
import { displayName } from "../lib/names.ts";
import { useElectionTitle, usePageTitle } from "../lib/page-title.ts";
import {
  followers,
  holders,
  namesTheWinner,
  otherDistrict,
  partyFact,
  type PartyRecordKind,
  partyRecordText,
  placeName,
  type RecordKind,
  type RecordValue,
  seatFact,
  seatRecordText,
  seatValue,
  womenFact,
  turnoutLeftOutNote,
  womenLeftOutNote,
  womenRecordText,
} from "../lib/records.ts";
import { seatPage } from "../lib/seat-page.ts";
import { SourceLink } from "../lib/source-link.tsx";
import { useRetry } from "../lib/use-retry.ts";

export interface RecordsSearch {
  readonly house?: "lok_sabha" | undefined;
}

export const Route = createFileRoute("/records")({
  validateSearch: (search: Record<string, unknown>): RecordsSearch => ({
    house: search.house === "lok_sabha" ? "lok_sabha" : undefined,
  }),
  component: RecordsPage,
});

const HOUSE_SEARCH: ReadonlyArray<readonly [House, RecordsSearch]> = [
  ["assembly", {}],
  ["lok_sabha", { house: "lok_sabha" }],
];

const LISTED_AT_ONCE = 5;

const posterLink =
  "underline decoration-neutral-500 underline-offset-4 hover:decoration-white focus-visible:outline-white!";

const rowLink = "flex min-h-11 min-w-0 rounded-lg px-2 py-1.5 hover:bg-neutral-100";

function RecordsPage() {
  const { house = "assembly" } = Route.useSearch();
  const { locale } = useLocale();
  const L = labels[locale];
  const atom = useMemo(() => recordsAtom(house), [house]);
  usePageTitle(L.records.title, L.houses[house]);
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">
          {L.records.title}
        </h1>
        <nav aria-label={L.mapOf} className="flex gap-0.5 rounded-xl bg-neutral-200/70 p-[3px]">
          {HOUSE_SEARCH.map(([option, search]) => (
            <Link
              key={option}
              to="/records"
              search={search}
              activeOptions={{ exact: true, includeSearch: true, includeHash: false }}
              className="inline-flex min-h-11 items-center rounded-lg px-3.5 text-sm font-medium text-neutral-700 hover:text-neutral-900 aria-[current=page]:bg-white aria-[current=page]:text-neutral-900 aria-[current=page]:shadow-card"
            >
              {L.houses[option]}
            </Link>
          ))}
        </nav>
      </div>
      <AsyncResultView
        result={useAtomValue(atom)}
        retry={useRetry(atom)}
        locale={locale}
        onSuccess={(records) => <Records key={house} records={records} locale={locale} />}
      />
    </div>
  );
}

function Records({ records, locale }: { records: ElectionRecords; locale: Locale }) {
  const L = labels[locale];
  const hash = useLocation({ select: (location) => location.hash });
  useEffect(() => {
    const open = () => document.getElementById(hash)?.scrollIntoView();
    open();
    void document.fonts.ready.then(open);
  }, [hash]);
  return (
    <>
      <p className="mt-2 max-w-2xl text-neutral-700">
        {L.records.intro(records.firstYear, records.lastYear)}
      </p>
      <div className="mt-6 grid gap-5 md:grid-cols-2">
        {records.seatRecords.map((record) => (
          <SeatRecordCard key={record.kind} records={records} record={record} locale={locale} />
        ))}
        <WomenCard records={records} locale={locale} />
        <PartyCard kind="different-party" records={records} locale={locale} />
        <PartyCard kind="same-party" records={records} locale={locale} />
      </div>
      <Coverage records={records} locale={locale} />
    </>
  );
}

function Card({
  kind,
  value: { number, unit },
  poster,
  text,
  locale,
  children,
}: {
  kind: RecordKind;
  value: RecordValue;
  poster: ReactNode;
  text: string;
  locale: Locale;
  children: ReactNode;
}) {
  const L = labels[locale];
  const isOpened = useLocation({ select: (location) => location.hash === kind });
  return (
    <article
      id={kind}
      aria-labelledby={`${kind}-title`}
      className={`flex min-w-0 scroll-mt-28 flex-col rounded-2xl bg-white sm:scroll-mt-20 ${isOpened ? "ring-4 ring-[#5598e7]" : "shadow-card"}`}
    >
      <div className="rounded-t-2xl bg-neutral-900 p-5 text-white sm:p-6">
        <h2 id={`${kind}-title`} className="font-medium text-neutral-300">
          <Link
            to="/records"
            search={(previous) => previous}
            hash={kind}
            className="-my-2.5 inline-block py-2.5 underline-offset-4 hover:underline focus-visible:outline-white!"
          >
            {L.records.kinds[kind]}
          </Link>
        </h2>
        <p className="mt-3 flex flex-wrap items-baseline gap-x-3">
          <span className="text-[clamp(3rem,16vw,4.5rem)] leading-none font-semibold tracking-tight tabular-nums">
            {number}
          </span>
          {unit === null ? null : <span className="text-xl font-medium">{unit}</span>}
        </p>
        {poster}
      </div>
      <div className="flex flex-1 flex-col p-3 sm:p-4">
        {children}
        <div role="group" aria-labelledby={`${kind}-title`} className="mt-auto px-2 pb-1">
          <ShareText text={text} copyLabel={L.records.copy} isQuiet locale={locale} />
        </div>
      </div>
    </article>
  );
}

function SeatRecordCard({
  records,
  record,
  locale,
}: {
  records: ElectionRecords;
  record: SeatRecord;
  locale: Locale;
}) {
  const L = labels[locale];
  const { kind, seats, sinceYear } = record;
  const first = holders(seats);
  const [holder] = first;
  if (holder === undefined) return null;
  return (
    <Card
      kind={kind}
      value={seatValue(kind, holder, locale)}
      text={seatRecordText(records, record, locale)}
      locale={locale}
      poster={first.map((seat) => (
        <Holder key={seat.constituency.id} kind={kind} seat={seat} locale={locale} />
      ))}
    >
      <Followers
        rows={followers(seats).map((seat) => ({
          key: seat.constituency.id,
          place: seat.place,
          value: seatValue(kind, seat, locale).number,
          election: seat.election,
          constituency: seat.constituency,
          winner: namesTheWinner(kind) ? winnerText(seat, locale) : null,
        }))}
        locale={locale}
      />
      <Note>
        {kind === "largest-margin" ? L.records.largeSeatsNote : null}
        {kind === "highest-nota" ? L.records.notaSince(sinceYear) : null}
        {kind === "youngest-winner" || kind === "oldest-winner"
          ? L.records.agesSince(sinceYear)
          : null}
      </Note>
      <Sources sources={first.map(({ source }) => source)} locale={locale} />
    </Card>
  );
}

const winnerText = ({ winner }: RecordSeat, locale: Locale): string =>
  `${displayName(winner.name, locale)} (${partyShort(winner.party, locale)})`;

function Holder({
  kind,
  seat,
  locale,
}: {
  kind: SeatRecord["kind"];
  seat: RecordSeat;
  locale: Locale;
}) {
  const L = labels[locale];
  const { constituency, election, winner, figures, value } = seat;
  return (
    <div className="mt-3">
      <p className="flex flex-wrap items-center gap-x-4 text-lg font-semibold">
        <Link
          to={seatPage(election.house)}
          params={{ constituencyId: constituency.id }}
          className={`inline-flex min-h-11 items-center wrap-anywhere ${posterLink}`}
        >
          {placeName(constituency, locale)}
        </Link>
        <YearLink
          election={election}
          className={`inline-flex min-h-11 items-center ${posterLink}`}
        />
      </p>
      <Picture kind={kind} figures={figures} value={value} locale={locale} />
      <p className="mt-2 text-neutral-200">{seatFact(kind, seat, locale)}</p>
      {namesTheWinner(kind) ? (
        <p className="flex flex-wrap items-center gap-x-1.5 text-neutral-300">
          {L.winner}:{" "}
          <Link
            to="/candidates/$candidateId"
            params={{ candidateId: winner.candidateId }}
            className={`inline-flex min-h-11 items-center text-white wrap-anywhere ${posterLink}`}
          >
            {winnerText(seat, locale)}
          </Link>
        </p>
      ) : null}
    </div>
  );
}

function YearLink({ election, className }: { election: Election; className: string }) {
  const electionTitle = useElectionTitle();
  return (
    <Link
      to="/elections/$electionId"
      params={{ electionId: election.id }}
      aria-label={electionTitle(election)}
      className={`tabular-nums ${className}`}
    >
      {election.year}
    </Link>
  );
}

function Bar({ percent, className }: { percent: number; className: string }) {
  return (
    <span
      className={`block h-3 min-w-0.5 rounded-sm ${className}`}
      style={{ width: `${percent}%` }}
    />
  );
}

function Picture({
  kind,
  figures,
  value,
  locale,
}: {
  kind: SeatRecord["kind"];
  figures: RecordFigures;
  value: number;
  locale: Locale;
}) {
  const L = labels[locale];
  switch (figures.type) {
    case "lead": {
      const { winnerVotes, runnerUpVotes } = figures;
      return (
        <div aria-hidden className="mt-1 space-y-1 text-xs text-neutral-300">
          <p>{L.winner}</p>
          <Bar percent={100} className="bg-white" />
          <p>{L.records.runnerUp}</p>
          <Bar percent={(100 * runnerUpVotes) / winnerVotes} className="bg-neutral-400" />
        </div>
      );
    }
    case "share":
      return (
        <div aria-hidden className="mt-2 rounded-sm bg-neutral-600">
          <Bar percent={(100 * figures.part) / figures.whole} className="bg-white" />
        </div>
      );
    case "count":
      return kind === "most-candidates" ? (
        <Dots total={value} filled={value} caption={L.records.dotIsCandidate} />
      ) : null;
  }
}

const dots = (from: number, to: number, columns: number): string => {
  let path = "";
  for (let index = from; index < to; index++) {
    path += `M${(index % columns) + 0.5} ${Math.floor(index / columns) + 0.5}h0`;
  }
  return path;
};

function Dots({ total, filled, caption }: { total: number; filled: number; caption: string }) {
  const columns = total > 500 ? 60 : total > 100 ? 40 : 20;
  return (
    <div aria-hidden className="mt-2">
      <svg
        viewBox={`0 0 ${columns} ${Math.ceil(total / columns)}`}
        className="block w-full fill-none"
        strokeWidth="0.62"
        strokeLinecap="round"
      >
        <path d={dots(0, filled, columns)} className="stroke-white" />
        <path d={dots(filled, total, columns)} className="stroke-neutral-600" />
      </svg>
      <p className="mt-1.5 text-xs text-neutral-300">{caption}</p>
    </div>
  );
}

interface FollowerRow {
  readonly key: string;
  readonly place: number;
  readonly value: string;
  readonly election: Election;
  readonly constituency: ConstituencySummary | null;
  readonly winner: string | null;
}

function Followers({ rows, locale }: { rows: ReadonlyArray<FollowerRow>; locale: Locale }) {
  const L = labels[locale];
  const electionTitle = useElectionTitle();
  if (rows.length === 0) return null;
  return (
    <>
      <h3 className="px-2 text-[13px] text-neutral-600">{L.records.next}</h3>
      <ol className="text-sm">
        {rows.map(({ key, place, value, election, constituency, winner }) => (
          <li
            key={key}
            value={place}
            className="grid grid-cols-[1.25rem_minmax(0,1fr)_auto] items-center border-neutral-100 [&+&]:border-t"
          >
            <span className="pl-2 text-neutral-600 tabular-nums">{place}</span>
            {constituency === null ? null : (
              <Link
                to={seatPage(election.house)}
                params={{ constituencyId: constituency.id }}
                className={`flex-col justify-center ${rowLink}`}
              >
                <span className="wrap-anywhere text-neutral-900">
                  {displayName(constituency.name, locale)}
                </span>
                <span className="text-[13px] wrap-anywhere text-neutral-600 empty:hidden">
                  {winner ?? otherDistrict(constituency, locale)}
                </span>
              </Link>
            )}
            <Link
              to="/elections/$electionId"
              params={{ electionId: election.id }}
              className={
                constituency === null
                  ? `col-span-2 items-center justify-between gap-x-3 ${rowLink}`
                  : `flex-col-reverse items-end justify-center ${rowLink}`
              }
            >
              <span className={constituency === null ? "" : "text-[13px] text-neutral-600"}>
                {constituency === null ? (
                  electionTitle(election)
                ) : (
                  <>
                    <span className="sr-only">{electionTitle(election)}</span>
                    <span aria-hidden className="tabular-nums">
                      {election.year}
                    </span>
                  </>
                )}
              </span>
              <span className="font-semibold text-neutral-900 tabular-nums">{value}</span>
            </Link>
          </li>
        ))}
      </ol>
    </>
  );
}

function Note({ children }: { children: ReactNode }) {
  return <p className="mt-2 px-2 text-xs text-neutral-600 empty:hidden">{children}</p>;
}

function Sources({ sources, locale }: { sources: ReadonlyArray<SourceRef>; locale: Locale }) {
  const L = labels[locale];
  return (
    <div className="mt-1 flex gap-1.5 px-2 text-xs text-neutral-600">
      <span className="shrink-0 py-3.5">{L.source}:</span>
      <span className="flex min-w-0 flex-wrap gap-x-3">
        {sources.map((source, index) => (
          <SourceLink
            key={source.sourceDocumentId}
            source={source}
            className="py-3.5 text-neutral-800 underline decoration-neutral-400 underline-offset-2 hover:decoration-neutral-800"
          >
            {index === 0 ? `${L.publishers[source.publisher] ?? source.publisher}, ` : null}
            {source.title}
          </SourceLink>
        ))}
      </span>
    </div>
  );
}

function WomenCard({ records, locale }: { records: ElectionRecords; locale: Locale }) {
  const L = labels[locale];
  const { womenElected, womenNotRecorded } = records;
  const first = holders(womenElected);
  const [holder] = first;
  if (holder === undefined) return null;
  return (
    <Card
      kind="women-elected"
      value={{ number: formatNumber(holder.won, locale), unit: L.records.women }}
      text={womenRecordText(records, womenElected, locale)}
      locale={locale}
      poster={first.map((row) => (
        <div key={row.election.id} className="mt-3">
          <p className="text-lg font-semibold">
            <YearLink
              election={row.election}
              className={`inline-flex min-h-11 items-center ${posterLink}`}
            />
          </p>
          <Dots total={row.seats} filled={row.won} caption={L.records.dotIsSeat} />
          <p className="mt-2 text-neutral-200">{womenFact(row, locale)}</p>
        </div>
      ))}
    >
      <Followers
        rows={followers(womenElected).map(({ place, election, won }) => ({
          key: election.id,
          place,
          value: formatNumber(won, locale),
          election,
          constituency: null,
          winner: null,
        }))}
        locale={locale}
      />
      <Note>{[...womenLeftOutNote(womenNotRecorded, locale), L.records.womenNote].join(" ")}</Note>
      <Sources sources={first.flatMap(({ sources }) => sources)} locale={locale} />
    </Card>
  );
}

function PartyCard({
  kind,
  records,
  locale,
}: {
  kind: PartyRecordKind;
  records: ElectionRecords;
  locale: Locale;
}) {
  const L = labels[locale];
  const { partyChanges, house } = records;
  const { seatsCompared, leftOut, sources } = partyChanges;
  const seats =
    kind === "different-party" ? partyChanges.differentEveryTime : partyChanges.sameEveryTime;
  const list = <PartySeatList kind={kind} seats={seats} house={house} locale={locale} />;
  return (
    <Card
      kind={kind}
      value={{
        number: formatNumber(seats.length, locale),
        unit: L.records.constituencies(seats.length),
      }}
      text={partyRecordText(records, kind, locale)}
      locale={locale}
      poster={
        <div className="mt-4">
          <Dots total={seatsCompared} filled={seats.length} caption={L.records.dotIsSeat} />
          <p className="mt-2 text-neutral-200">{partyFact(kind, partyChanges, locale)}</p>
        </div>
      }
    >
      {seats.length <= LISTED_AT_ONCE ? (
        list
      ) : (
        <details>
          <summary className="min-h-11 cursor-pointer rounded-lg px-2 py-3 text-sm font-medium text-neutral-800 hover:bg-neutral-100">
            {L.records.showSeats(formatNumber(seats.length, locale))}
          </summary>
          {list}
        </details>
      )}
      <Note>
        {L.records.boundariesNote}{" "}
        {leftOut.length === 0
          ? null
          : `${L.records.seatsLeftOut(leftOut.map(({ name }) => displayName(name, locale)).join(", "))} `}
        {L.partyIdentityNote}
      </Note>
      <Sources sources={sources} locale={locale} />
    </Card>
  );
}

function PartySeatList({
  kind,
  seats,
  house,
  locale,
}: {
  kind: PartyRecordKind;
  seats: ReadonlyArray<SeatParties>;
  house: House;
  locale: Locale;
}) {
  if (seats.length === 0) return null;
  return (
    <ul className="text-sm">
      {seats.map(({ constituency, parties }) => (
        <li key={constituency.id} className="border-neutral-100 [&+&]:border-t">
          <Link
            to={seatPage(house)}
            params={{ constituencyId: constituency.id }}
            className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 rounded-lg px-2 py-1.5 hover:bg-neutral-100"
          >
            <span className="font-medium wrap-anywhere text-neutral-900">
              {placeName(constituency, locale)}
            </span>
            <span className="text-[13px] text-neutral-600 tabular-nums">
              {(kind === "same-party" ? parties.slice(0, 1) : parties)
                .map(({ year, party }) =>
                  kind === "same-party"
                    ? partyShort(party, locale)
                    : `${year} ${partyShort(party, locale)}`,
                )
                .join(" · ")}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function Coverage({ records, locale }: { records: ElectionRecords; locale: Locale }) {
  const L = labels[locale];
  return (
    <section className="mt-10 max-w-3xl">
      <h2 className="text-lg font-semibold text-neutral-900">{L.records.coverage}</h2>
      <ul className="mt-2 list-disc space-y-2 pl-5 text-sm text-neutral-700">
        <li>{L.records.generalOnly}</li>
        <li>{L.records.oneElection}</li>
        <li>
          {L.turnoutNote} {L.records.votersListNote}
        </li>
        {turnoutLeftOutNote(records.turnoutLeftOut, locale).map((note) => (
          <li key={note}>{note}</li>
        ))}
        <li>{L.mayNotHoldSeat}</li>
      </ul>
    </section>
  );
}
