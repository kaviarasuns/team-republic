import { useAtomValue } from "@effect/atom-react";
import {
  electionsAtom,
  formatNumber,
  formatPercent,
  labels,
  latestElectionMapAtom,
  type Locale,
  marginPercent,
  partyShort,
  partyText,
  shownElectionMapAtom,
} from "@team-republic/client";
import type { ConstituencyId, Election, ElectionId, ElectionMap } from "@team-republic/contracts";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SeatPanel } from "../components/seat-panel.tsx";
import { VacantTag } from "../components/vacant-tag.tsx";
import { AsyncResultView } from "../lib/async-result-view.tsx";
import { stepSeat } from "../lib/directory.ts";
import {
  matchesMla,
  type Measure,
  MEASURES,
  type Order,
  rankMlas,
  type RankedMla,
  type WonSeat,
  wonSeats,
} from "../lib/leaderboard.ts";
import { useLocale } from "../lib/locale.tsx";
import { displayName } from "../lib/names.ts";
import { useElectionTitle, usePageTitle } from "../lib/page-title.ts";
import { useRetry } from "../lib/use-retry.ts";

const ASSEMBLY_SEATS = 234;
const BOARD_SIZE = 5;

const BOARDS = [
  { key: "margin", sort: "margin", order: "desc" },
  { key: "share", sort: "share", order: "desc" },
  { key: "votes", sort: "votes", order: "desc" },
  { key: "closest", sort: "lead", order: "asc" },
] as const satisfies ReadonlyArray<{ key: string; sort: Measure; order: Order }>;

export interface LeaderboardSearch {
  readonly election?: ElectionId | undefined;
  readonly sort?: Measure | undefined;
  readonly order?: "asc" | undefined;
  readonly seat?: ConstituencyId | undefined;
}

export const Route = createFileRoute("/leaderboard")({
  validateSearch: (search: Record<string, unknown>): LeaderboardSearch => {
    const sort = MEASURES.find((measure) => measure === search.sort);
    return {
      ...(typeof search.election === "string" && search.election !== ""
        ? { election: search.election as ElectionId }
        : {}),
      ...(sort === undefined || sort === "margin" ? {} : { sort }),
      ...(search.order === "asc" ? { order: "asc" as const } : {}),
      ...(typeof search.seat === "string" && search.seat !== ""
        ? { seat: search.seat as ConstituencyId }
        : {}),
    };
  },
  loaderDeps: ({ search }) => ({ election: search.election }),
  loader: ({ context, deps }) =>
    context.startLoading(
      deps.election === undefined ? latestElectionMapAtom : shownElectionMapAtom(deps.election),
      electionsAtom,
    ),
  component: LeaderboardPage,
});

const sorting = (sort: Measure, order: Order): Pick<LeaderboardSearch, "sort" | "order"> => ({
  sort: sort === "margin" ? undefined : sort,
  order: order === "asc" ? "asc" : undefined,
});

const voteCount = (votes: number, locale: Locale) =>
  labels[locale].voteCount(formatNumber(votes, locale), votes);

const measureText = (seat: WonSeat, measure: Measure, locale: Locale): string => {
  switch (measure) {
    case "votes":
      return formatNumber(seat.winner.totalVotes, locale);
    case "share":
      return formatPercent(seat.winner.voteShare, locale);
    case "lead":
      return seat.margin === null ? "–" : formatNumber(seat.margin, locale);
    case "margin":
      return seat.margin === null ? "–" : marginPercent(seat, locale);
  }
};

function LeaderboardPage() {
  const { locale } = useLocale();
  const L = labels[locale];
  const search = Route.useSearch();
  const elections = useAtomValue(electionsAtom);
  const years = AsyncResult.isSuccess(elections)
    ? elections.value.elections.filter(({ kind }) => kind === "general")
    : [];
  const shownId =
    search.election === undefined
      ? years[0]?.id
      : years.find(({ id }) => id === search.election)?.id;
  const notRanked =
    AsyncResult.isSuccess(elections) && search.election !== undefined && shownId === undefined;
  const mapAtom =
    search.election === undefined ? latestElectionMapAtom : shownElectionMapAtom(search.election);
  const result = useAtomValue(mapAtom);
  const retry = useRetry(electionsAtom, mapAtom);
  const data = AsyncResult.isSuccess(result) && !notRanked ? result.value : null;
  const electionTitle = useElectionTitle();
  const openSeat = data?.constituencies.find(({ constituency }) => constituency.id === search.seat);
  usePageTitle(
    openSeat === undefined ? L.leaderboard : displayName(openSeat.constituency.name, locale),
    data === null ? null : electionTitle(data.election),
  );

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">{L.leaderboard}</h1>
      <YearChips years={years} shown={shownId ?? null} locale={locale} />
      {notRanked ? (
        <p className="py-8 text-center text-neutral-600" role="status">
          {L.notFound}
        </p>
      ) : (
        <AsyncResultView
          result={result}
          retry={retry}
          locale={locale}
          onSuccess={(map) => <Leaderboard key={map.election.id} data={map} locale={locale} />}
        />
      )}
    </div>
  );
}

function YearChips({
  years,
  shown,
  locale,
}: {
  years: ReadonlyArray<Election>;
  shown: ElectionId | null;
  locale: Locale;
}) {
  const listRef = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const list = listRef.current;
    const current = list?.querySelector<HTMLElement>("[data-shown]");
    if (list === null || current === null || current === undefined) return;
    const box = list.getBoundingClientRect();
    const chip = current.getBoundingClientRect();
    if (chip.left < box.left || chip.right > box.right) {
      list.scrollLeft += chip.left - box.left - (box.width - chip.width) / 2;
    }
  }, [shown, years.length]);
  if (years.length < 2) return null;
  return (
    <nav aria-label={labels[locale].electionYear} className="-mx-4 mt-3 mb-5">
      <ul
        ref={listRef}
        className="flex [scrollbar-width:none] gap-1.5 overflow-x-auto px-4 py-1 [&::-webkit-scrollbar]:hidden"
      >
        {years.map((election) => {
          const current = election.id === shown;
          return (
            <li key={election.id} data-shown={current || undefined} className="shrink-0">
              <Link
                from="/leaderboard"
                to="/leaderboard"
                search={({ sort, order }) => ({ sort, order, election: election.id })}
                resetScroll={false}
                aria-current={current ? "true" : undefined}
                className={`flex h-11 items-center rounded-full px-3.5 text-sm tabular-nums transition-transform duration-150 ease-out-strong active:scale-[0.97] ${
                  current
                    ? "bg-neutral-900 font-semibold text-white"
                    : "bg-white text-neutral-700 shadow-card hover:text-neutral-900"
                }`}
              >
                {election.year}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function Leaderboard({ data, locale }: { data: ElectionMap; locale: Locale }) {
  const L = labels[locale];
  const { sort = "margin", order = "desc", seat } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const [query, setQuery] = useState("");
  const tableRef = useRef<HTMLHeadingElement>(null);
  const seats = useMemo(() => wonSeats(data.constituencies), [data.constituencies]);
  const ranked = useMemo(() => rankMlas(seats, sort, order), [seats, sort, order]);
  const q = query.trim().toLowerCase();
  const shown = useMemo(
    () => ranked.filter(({ seat: item }) => matchesMla(item, q, locale)),
    [ranked, q, locale],
  );

  const selected = seats.find(({ constituency }) => constituency.id === seat);
  const steps = useMemo(() => shown.map((item) => item.seat.constituency.id), [shown]);
  const showSeat = useCallback(
    (next: ConstituencyId | undefined) =>
      void navigate({
        search: (prev) => ({ ...prev, seat: next }),
        replace: true,
        resetScroll: false,
      }),
    [navigate],
  );
  const close = useCallback(() => showSeat(undefined), [showSeat]);
  const step = useCallback(
    (delta: -1 | 1) => {
      const next = seat === undefined ? null : stepSeat(steps, seat, delta);
      if (next !== null) showSeat(next);
    },
    [seat, showSeat, steps],
  );

  const openTable = (nextSort: Measure, nextOrder: Order) => {
    setQuery("");
    void navigate({
      search: (prev) => ({ ...prev, ...sorting(nextSort, nextOrder) }),
      replace: true,
      resetScroll: false,
    });
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    tableRef.current?.focus({ preventScroll: true });
    tableRef.current?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
  };

  const missing = ASSEMBLY_SEATS - seats.length;
  return (
    <>
      <div className="grid items-start gap-4 md:grid-cols-2">
        {BOARDS.map((board) => (
          <Board
            key={board.key}
            board={board}
            seats={seats}
            electionId={data.election.id}
            onOpenTable={() => openTable(board.sort, board.order)}
            onOpenSeat={() => setQuery("")}
            locale={locale}
          />
        ))}
      </div>

      <h2
        ref={tableRef}
        tabIndex={-1}
        className="mt-10 scroll-mt-28 text-lg font-semibold text-neutral-900 outline-none sm:scroll-mt-20"
      >
        {L.mlasElected(formatNumber(seats.length, locale), data.election.year)}
      </h2>
      <div className="mt-3 mb-3 flex flex-wrap items-center gap-x-4 gap-y-2.5">
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={L.searchMlas}
          aria-label={L.searchMlas}
          autoComplete="off"
          spellCheck={false}
          className="h-11 w-full rounded-xl bg-white px-3.5 text-base shadow-card outline-none placeholder:text-neutral-500 focus-visible:shadow-[0_0_0_1px_rgb(0_0_0/0.5),0_0_0_4px_rgb(0_0_0/0.06)] sm:h-10 sm:text-sm md:max-w-md"
        />
        <label className="flex min-w-0 items-center gap-3 text-sm font-medium text-neutral-700 lg:hidden">
          <span className="shrink-0">{L.rankBy}</span>
          <select
            value={`${sort} ${order}`}
            onChange={(event) => {
              const [nextSort, nextOrder] = event.target.value.split(" ") as [Measure, Order];
              void navigate({
                search: (prev) => ({ ...prev, ...sorting(nextSort, nextOrder) }),
                replace: true,
                resetScroll: false,
              });
            }}
            className="h-11 min-w-0 rounded-lg border border-neutral-300 bg-white px-2.5 text-base font-normal text-neutral-900"
          >
            {MEASURES.flatMap((measure) => [
              <option key={`${measure} desc`} value={`${measure} desc`}>
                {L.highestFirst(L.leaderboardMeasure[measure])}
              </option>,
              <option key={`${measure} asc`} value={`${measure} asc`}>
                {L.lowestFirst(L.leaderboardMeasure[measure])}
              </option>,
            ])}
          </select>
        </label>
        <span className="text-sm text-neutral-600 tabular-nums" role="status">
          {q === ""
            ? ""
            : shown.length === 0
              ? L.noMlaMatches
              : L.matching(formatNumber(shown.length, locale))}
        </span>
      </div>
      {shown.length === 0 ? null : (
        <RankingTable
          rows={shown}
          sort={sort}
          order={order}
          onOpen={(id) => showSeat(id)}
          locale={locale}
        />
      )}
      <p className="mt-4 max-w-2xl text-xs text-neutral-600">
        {L.leaderboardNote}
        {missing > 0 ? ` ${L.missingSeats(formatNumber(missing, locale), missing)}` : null}
      </p>

      {selected === undefined ? null : (
        <SeatPanel
          election={data.election}
          constituency={selected.constituency}
          position={steps.indexOf(selected.constituency.id)}
          total={steps.length}
          onStep={step}
          onClose={close}
          locale={locale}
        />
      )}
    </>
  );
}

function PartyTag({ seat, locale }: { seat: WonSeat; locale: Locale }) {
  const { party } = seat.winner;
  return (
    <span
      title={party === null ? labels[locale].independent : partyText(party, locale)}
      className="inline-block rounded bg-white px-1.5 py-px text-xs font-semibold text-neutral-700 shadow-[inset_0_0_0_1px_rgb(0_0_0/0.1)]"
    >
      {partyShort(party, locale)}
    </span>
  );
}

const seatText = ({ constituency }: WonSeat, locale: Locale): string =>
  [
    displayName(constituency.name, locale),
    ...(constituency.district === null ? [] : [displayName(constituency.district, locale)]),
  ].join(" · ");

function Board({
  board: { key, sort, order },
  seats,
  electionId,
  onOpenTable,
  onOpenSeat,
  locale,
}: {
  board: (typeof BOARDS)[number];
  seats: ReadonlyArray<WonSeat>;
  electionId: ElectionId;
  onOpenTable: () => void;
  onOpenSeat: () => void;
  locale: Locale;
}) {
  const L = labels[locale];
  const { title, note } = L.leaderboardBoards[key];
  const top = useMemo(
    () => rankMlas(seats, sort, order).slice(0, BOARD_SIZE),
    [order, seats, sort],
  );
  const headline = (seat: WonSeat) =>
    key === "closest" && seat.margin !== null
      ? voteCount(seat.margin, locale)
      : measureText(seat, sort, locale);
  const detail = (seat: WonSeat) => {
    if (key === "votes") return L.shareOfVotes(measureText(seat, "share", locale));
    if (key === "share") return voteCount(seat.winner.totalVotes, locale);
    if (key === "closest") return measureText(seat, "margin", locale);
    return seat.margin === null ? null : voteCount(seat.margin, locale);
  };
  return (
    <section className="min-w-0 rounded-xl bg-white p-2 shadow-card">
      <header className="px-3 pt-2.5 pb-3">
        <h2 className="font-semibold text-neutral-900">{title}</h2>
        <p className="text-[13px] text-neutral-600">{note}</p>
      </header>
      <ol>
        {top.map(({ place, seat }, index) => (
          <li key={seat.constituency.id}>
            <Link
              from="/leaderboard"
              to="/leaderboard"
              search={{ election: electionId, ...sorting(sort, order), seat: seat.constituency.id }}
              onClick={onOpenSeat}
              resetScroll={false}
              className={
                index === 0
                  ? "mb-1.5 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-x-4 rounded-lg bg-neutral-100 px-3 py-3.5 hover:bg-neutral-200/70"
                  : "grid grid-cols-[1.75rem_minmax(0,1fr)_auto] items-center gap-x-2.5 rounded-lg px-3 py-1.5 text-sm hover:bg-neutral-100"
              }
            >
              {index === 0 ? null : <span className="text-neutral-500 tabular-nums">{place}</span>}
              <span className="min-w-0 break-words">
                <span
                  className={`font-semibold text-neutral-900 ${index === 0 ? "text-lg leading-snug" : ""}`}
                >
                  {displayName(seat.winner.name, locale)}
                </span>{" "}
                <PartyTag seat={seat} locale={locale} />{" "}
                {seat.isVacant ? <VacantTag locale={locale} /> : null}
                <span className="block text-[13px] text-neutral-600">{seatText(seat, locale)}</span>
              </span>
              <span className="text-right font-semibold text-neutral-900 tabular-nums">
                <span className={index === 0 ? "text-2xl tracking-tight sm:text-3xl" : ""}>
                  {headline(seat)}
                </span>
                {index === 0 ? (
                  <span className="block text-xs font-normal text-neutral-600">{detail(seat)}</span>
                ) : null}
              </span>
            </Link>
          </li>
        ))}
      </ol>
      <button
        type="button"
        onClick={onOpenTable}
        aria-label={`${title}: ${L.fullRanking}`}
        className="mt-1 min-h-11 w-full rounded-lg px-3 text-left text-sm font-medium text-neutral-700 hover:bg-neutral-100 hover:text-neutral-900"
      >
        {L.fullRanking}
      </button>
    </section>
  );
}

const headCell =
  "tall:sticky top-14 z-10 border-b border-neutral-200 bg-white p-0 font-normal text-neutral-600";

function RankingTable({
  rows,
  sort,
  order,
  onOpen,
  locale,
}: {
  rows: ReadonlyArray<RankedMla>;
  sort: Measure;
  order: Order;
  onOpen: (id: ConstituencyId) => void;
  locale: Locale;
}) {
  const L = labels[locale];
  return (
    <table className="w-full border-separate border-spacing-0 rounded-xl bg-white text-sm shadow-card">
      <thead className="max-lg:hidden">
        <tr>
          <th scope="col" className={`${headCell} w-16 rounded-tl-xl px-3.5 text-left`}>
            {L.rank}
          </th>
          <th scope="col" className={`${headCell} px-3 text-left`}>
            {L.mla}
          </th>
          <th scope="col" className={`${headCell} px-3 text-left`}>
            {L.party}
          </th>
          {MEASURES.map((measure) => {
            const active = measure === sort;
            return (
              <th
                key={measure}
                scope="col"
                aria-sort={active ? (order === "asc" ? "ascending" : "descending") : undefined}
                className={`${headCell} last:rounded-tr-xl`}
              >
                <Link
                  from="/leaderboard"
                  to="/leaderboard"
                  search={(prev) => ({
                    ...prev,
                    ...sorting(measure, active && order === "desc" ? "asc" : "desc"),
                  })}
                  replace
                  resetScroll={false}
                  className={`flex min-h-10 items-center justify-end gap-1 px-3 text-right hover:text-neutral-900 ${
                    active ? "font-semibold text-neutral-900" : ""
                  }`}
                >
                  <span aria-hidden className={active ? "" : "invisible"}>
                    {order === "asc" ? "↑" : "↓"}
                  </span>
                  {L.leaderboardMeasure[measure]}
                </Link>
              </th>
            );
          })}
        </tr>
      </thead>
      <tbody>
        {rows.map(({ place, seat }) => (
          <tr
            key={seat.constituency.id}
            onClick={(event) => {
              if (event.target instanceof Element && event.target.closest("a") !== null) return;
              onOpen(seat.constituency.id);
            }}
            className="cursor-pointer hover:bg-neutral-50 [&:not(:first-child)>td]:border-t [&>td]:border-neutral-100"
          >
            <td className="w-12 py-2 pl-3.5 text-neutral-500 tabular-nums lg:w-16">
              <span className="sr-only lg:hidden">{L.rank} </span>
              {place ?? "–"}
            </td>
            <td className="px-3 py-2 wrap-anywhere">
              <Link
                from="/leaderboard"
                to="/leaderboard"
                search={(prev) => ({ ...prev, seat: seat.constituency.id })}
                replace
                resetScroll={false}
                className="font-semibold text-neutral-900"
              >
                {displayName(seat.winner.name, locale)}
              </Link>{" "}
              <span className="lg:hidden">
                <PartyTag seat={seat} locale={locale} />{" "}
              </span>
              {seat.isVacant ? <VacantTag locale={locale} /> : null}
              <span className="block text-[13px] text-neutral-600">{seatText(seat, locale)}</span>
            </td>
            <td className="px-3 py-2 max-lg:hidden">
              <PartyTag seat={seat} locale={locale} />
            </td>
            {MEASURES.map((measure) => (
              <td
                key={measure}
                className={`px-3 py-2 text-right whitespace-nowrap tabular-nums ${
                  measure === sort
                    ? "font-semibold text-neutral-900"
                    : "text-neutral-600 max-lg:hidden"
                }`}
              >
                <span className="sr-only lg:hidden">{L.leaderboardMeasure[measure]}: </span>
                {measureText(seat, measure, locale)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
