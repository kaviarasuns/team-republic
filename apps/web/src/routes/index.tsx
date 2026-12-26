import { useAtomValue } from "@effect/atom-react";
import {
  electionsAtom,
  featuredParties,
  formatNumber,
  labels,
  latestElectionMapAtom,
  type Locale,
  partyColor,
  partyText,
  shownElectionMapAtom,
} from "@team-republic/client";
import type {
  ConstituencyId,
  ConstituencyOutcome,
  ElectionId,
  ElectionMap,
  PartyId,
} from "@team-republic/contracts";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { GuideLink } from "../components/guide-link.tsx";
import { MySeat } from "../components/my-seat.tsx";
import { Highlights } from "../components/site-menu.tsx";
import { SeatPanel } from "../components/seat-panel.tsx";
import { VacantTag } from "../components/vacant-tag.tsx";
import { YearPicker } from "../components/year-picker.tsx";
import { AsyncResultView, LoadFailed } from "../lib/async-result-view.tsx";
import {
  filterSeats,
  groupKind,
  groupSeats,
  type ReservationFilter,
  type SeatGroup,
  stepSeat,
} from "../lib/directory.ts";
import { useLocale } from "../lib/locale.tsx";
import { displayName } from "../lib/names.ts";
import { useElectionTitle, usePageTitle } from "../lib/page-title.ts";
import { symbolImageUrl } from "../lib/party-symbols.ts";
import { useRetry } from "../lib/use-retry.ts";

export interface ConstituenciesSearch {
  readonly election?: ElectionId | undefined;
  readonly seat?: ConstituencyId | undefined;
}

export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>): ConstituenciesSearch => {
    const result: { election?: ElectionId; seat?: ConstituencyId } = {};
    if (typeof search.election === "string" && search.election !== "") {
      result.election = search.election as ElectionId;
    }
    if (typeof search.seat === "string" && search.seat !== "") {
      result.seat = search.seat as ConstituencyId;
    }
    return result;
  },
  loaderDeps: ({ search }) => ({ election: search.election }),
  loader: ({ context, deps }) =>
    context.startLoading(
      deps.election === undefined ? latestElectionMapAtom : shownElectionMapAtom(deps.election),
      electionsAtom,
    ),
  component: ConstituenciesPage,
});

function ConstituenciesPage() {
  const { locale } = useLocale();
  const L = labels[locale];
  const search = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const elections = useAtomValue(electionsAtom);
  const mapAtom =
    search.election === undefined ? latestElectionMapAtom : shownElectionMapAtom(search.election);
  const result = useAtomValue(mapAtom);
  const retry = useRetry(electionsAtom, mapAtom);
  const data = AsyncResult.isSuccess(result) ? result.value : null;
  const openSeat = data?.constituencies.find(({ constituency }) => constituency.id === search.seat);
  const electionTitle = useElectionTitle();
  usePageTitle(
    openSeat === undefined ? L.constituencies : displayName(openSeat.constituency.name, locale),
    data === null ? null : electionTitle(data.election),
  );

  return (
    <div>
      <MySeat locale={locale} />
      <Highlights locale={locale} />
      <div className="mb-2 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">
            {L.constituencies}
          </h1>
          {data !== null ? (
            <p className="mt-1 text-sm text-neutral-600">
              {electionTitle(data.election)} ·{" "}
              {L.seatCount(
                formatNumber(data.constituencies.length, locale),
                data.constituencies.length,
              )}
            </p>
          ) : null}
        </div>
        <YearPicker
          className=""
          selected={data?.election.id ?? search.election ?? null}
          onSelect={(next) => void navigate({ search: { election: next } })}
          locale={locale}
        />
      </div>
      {data !== null && AsyncResult.isFailure(elections) ? (
        <LoadFailed className="mb-2" retry={retry} locale={locale} />
      ) : null}
      {data !== null ? (
        <Directory data={data} seat={search.seat ?? null} locale={locale} />
      ) : (
        <AsyncResultView result={result} retry={retry} locale={locale} onSuccess={() => null} />
      )}
    </div>
  );
}

const subscribeMedia = (query: string) => (onChange: () => void) => {
  const list = window.matchMedia(query);
  list.addEventListener("change", onChange);
  return () => list.removeEventListener("change", onChange);
};

function useMediaQuery(query: string): boolean {
  const subscribe = useMemo(() => subscribeMedia(query), [query]);
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches);
}

const groupId = (key: string) => `group-${key.replace(/\s+/g, "-")}`;

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) || target.isContentEditable);

function Directory({
  data,
  seat,
  locale,
}: {
  data: ElectionMap;
  seat: ConstituencyId | null;
  locale: Locale;
}) {
  const L = labels[locale];
  const navigate = useNavigate({ from: Route.fullPath });
  const [query, setQuery] = useState("");
  const [reservation, setReservation] = useState<ReservationFilter>("all");
  const q = query.trim().toLowerCase();
  const filtering = q !== "" || reservation !== "all";
  const narrow = useMediaQuery("(max-width: 767px)");
  const searchRef = useRef<HTMLInputElement>(null);

  const featured = useMemo(() => featuredParties(data.partySeatTotals), [data.partySeatTotals]);
  const kind = useMemo(() => groupKind(data.constituencies), [data.constituencies]);
  const allGroups = useMemo(
    () => groupSeats(data.constituencies, kind, locale),
    [data.constituencies, kind, locale],
  );
  const groups = useMemo(
    () => groupSeats(filterSeats(data.constituencies, q, reservation, locale), kind, locale),
    [data.constituencies, kind, locale, q, reservation],
  );
  const shownCount = groups.reduce((sum, group) => sum + group.seats.length, 0);

  const selected = useMemo(
    () => data.constituencies.find((item) => item.constituency.id === seat) ?? null,
    [data.constituencies, seat],
  );
  const order = useMemo(() => {
    const visible = groups.flatMap((group) => group.seats.map((item) => item.constituency.id));
    if (selected !== null && visible.includes(selected.constituency.id)) return visible;
    return allGroups.flatMap((group) => group.seats.map((item) => item.constituency.id));
  }, [allGroups, groups, selected]);

  const closeSeat = useCallback(
    () =>
      void navigate({
        search: (prev) => ({ ...prev, seat: undefined }),
        replace: true,
        resetScroll: false,
      }),
    [navigate],
  );
  const step = useCallback(
    (delta: -1 | 1) => {
      if (selected === null) return;
      const next = stepSeat(order, selected.constituency.id, delta);
      if (next !== null) {
        void navigate({
          search: (prev) => ({ ...prev, seat: next }),
          replace: true,
          resetScroll: false,
        });
        document
          .querySelector(`[data-seat="${CSS.escape(next)}"]`)
          ?.scrollIntoView({ block: "nearest" });
      }
    },
    [navigate, order, selected],
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "/" || seat !== null || isTyping(event.target)) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      event.preventDefault();
      searchRef.current?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [seat]);

  const [visibleGroups, setVisibleGroups] = useState<ReadonlySet<string>>(new Set());
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) =>
        setVisibleGroups((previous) => {
          const next = new Set(previous);
          for (const entry of entries) {
            const key = (entry.target as HTMLElement).dataset.group ?? "";
            if (entry.isIntersecting) next.add(key);
            else next.delete(key);
          }
          return next;
        }),
      { rootMargin: "-120px 0px 0px 0px" },
    );
    document.querySelectorAll("[data-group]").forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [groups, narrow]);

  const [unfolded, setUnfolded] = useState<ReadonlySet<string>>(new Set());
  const rememberFold = (key: string, open: boolean, byHand: boolean) => {
    if (open && filtering && !byHand) return;
    setUnfolded((previous) => {
      if (previous.has(key) === open) return previous;
      const next = new Set(previous);
      if (open) next.add(key);
      else next.delete(key);
      return next;
    });
  };

  const jump = (key: string) => {
    const element = document.getElementById(groupId(key));
    if (element === null) return;
    if (element instanceof HTMLDetailsElement) element.open = true;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    element.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
    element.setAttribute("data-flash", "");
    window.setTimeout(() => element.removeAttribute("data-flash"), 450);
  };

  const jumpLabel = kind === "district" ? L.jumpToDistrict : L.jumpToLetter;
  const shownKeys = new Set(groups.map((group) => group.key));

  return (
    <>
      <div className="tall:sticky top-25 z-10 -mx-4 flex flex-wrap items-center gap-2.5 bg-neutral-50 px-4 py-2.5 sm:top-14">
        <label className="relative flex min-w-[min(12rem,100%)] flex-[1_1_16rem] items-center sm:max-w-md">
          <span className="sr-only">{L.search}</span>
          <svg
            className="pointer-events-none absolute left-3 text-neutral-500"
            width="15"
            height="15"
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden
          >
            <circle cx="7" cy="7" r="5" stroke="currentColor" strokeWidth="1.6" />
            <path
              d="M11 11l3.5 3.5"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </svg>
          <input
            ref={searchRef}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape" && query !== "") {
                event.preventDefault();
                setQuery("");
              }
            }}
            placeholder={L.search}
            autoComplete="off"
            spellCheck={false}
            className="peer h-11 w-full rounded-xl bg-white pr-9 pl-9 text-base shadow-card outline-none placeholder:text-neutral-500 focus-visible:shadow-[0_0_0_1px_rgb(0_0_0/0.5),0_0_0_4px_rgb(0_0_0/0.06)] sm:h-10 sm:text-sm [&::-webkit-search-cancel-button]:hidden"
          />
          <kbd
            aria-hidden
            className="pointer-events-none absolute right-2.5 hidden rounded-md bg-neutral-50 px-1.5 py-0.5 font-mono text-[11px] text-neutral-500 shadow-card peer-focus:opacity-0 peer-[:not(:placeholder-shown)]:opacity-0 [@media(pointer:fine)]:block"
          >
            /
          </kbd>
        </label>
        <ReservationSwitch value={reservation} onChange={setReservation} locale={locale} />
        <label className="min-w-26 flex-1 md:hidden">
          <span className="sr-only">{jumpLabel}</span>
          <select
            value=""
            onChange={(event) => event.target.value !== "" && jump(event.target.value)}
            className="h-11 w-full rounded-xl bg-white px-2.5 text-sm font-medium shadow-card"
          >
            <option value="">{jumpLabel}</option>
            {groups.map((group) => (
              <option key={group.key} value={group.key}>
                {group.label}
              </option>
            ))}
          </select>
        </label>
        <span className="text-sm text-neutral-500 tabular-nums" role="status">
          {filtering ? L.matching(formatNumber(shownCount, locale)) : ""}
        </span>
        {reservation === "all" ? null : (
          <GuideLink topic="reserved" subject={L.reserved[reservation]} locale={locale} />
        )}
      </div>

      <div className="mt-2 grid items-start gap-7 md:grid-cols-[10.5rem_minmax(0,1fr)]">
        <nav
          aria-label={jumpLabel}
          className="sticky top-[7.5rem] hidden max-h-[calc(100dvh-8.5rem)] overflow-y-auto overscroll-contain pb-6 md:block"
        >
          <p className="mb-1.5 pl-2.5 text-xs font-semibold text-neutral-500">{jumpLabel}</p>
          <ul>
            {allGroups.map((group) => {
              const shown = groups.find((item) => item.key === group.key);
              return (
                <li key={group.key}>
                  <a
                    href={`#${groupId(group.key)}`}
                    onClick={(event) => {
                      event.preventDefault();
                      jump(group.key);
                    }}
                    aria-disabled={!shownKeys.has(group.key) || undefined}
                    className={`flex justify-between gap-2 rounded-md px-2.5 py-1 text-[13px] transition-colors duration-150 ease-out hover:bg-neutral-200/60 hover:text-neutral-900 aria-disabled:pointer-events-none aria-disabled:opacity-35 ${
                      visibleGroups.has(group.key) ? "text-neutral-900" : "text-neutral-500"
                    }`}
                  >
                    <span className="truncate">{group.label}</span>
                    <span className="tabular-nums">
                      {formatNumber(shown?.seats.length ?? 0, locale)}
                    </span>
                  </a>
                </li>
              );
            })}
          </ul>
        </nav>

        {groups.length === 0 ? (
          <div className="py-12 text-center text-neutral-600">
            <p role="status">{L.noSearchResults}</p>
            {q === "" ? null : (
              <Link
                to="/candidates"
                search={{ q: query.trim() }}
                className="mt-3 inline-block font-medium break-words text-neutral-900 underline decoration-neutral-300 underline-offset-2 hover:decoration-neutral-800"
              >
                {L.searchCandidatesFor(query.trim())}
              </Link>
            )}
          </div>
        ) : (
          <div className="gap-4 sm:max-md:columns-2 lg:columns-2 xl:columns-3">
            {groups.map((group) => (
              <GroupCard
                key={group.key}
                group={group}
                collapsible={narrow}
                open={filtering || unfolded.has(group.key)}
                onToggle={(open, byHand) => rememberFold(group.key, open, byHand)}
                query={q}
                selected={seat}
                electionId={data.election.id}
                featured={featured}
                locale={locale}
              />
            ))}
          </div>
        )}
      </div>

      {selected !== null ? (
        <SeatPanel
          election={data.election}
          constituency={selected.constituency}
          position={order.indexOf(selected.constituency.id)}
          total={order.length}
          onStep={step}
          onClose={closeSeat}
          locale={locale}
        />
      ) : null}
    </>
  );
}

function ReservationSwitch({
  value,
  onChange,
  locale,
}: {
  value: ReservationFilter;
  onChange: (value: ReservationFilter) => void;
  locale: Locale;
}) {
  const L = labels[locale];
  const options: ReadonlyArray<[ReservationFilter, string, string]> = [
    ["all", L.all, L.all],
    ["SC", L.reservedShort.SC, L.reserved.SC],
    ["ST", L.reservedShort.ST, L.reserved.ST],
  ];
  return (
    <div
      role="group"
      aria-label={L.reservationFilter}
      className="inline-flex max-w-full flex-wrap gap-0.5 rounded-xl bg-neutral-200/70 p-[3px]"
    >
      {options.map(([option, text, title]) => (
        <button
          key={option}
          type="button"
          aria-pressed={value === option}
          title={title}
          onClick={() => onChange(option)}
          className="h-11 min-w-11 rounded-lg px-2.5 md:h-[30px] md:px-3 text-sm font-medium whitespace-nowrap text-neutral-600 transition-[background-color,color,box-shadow,transform] duration-150 ease-out-strong hover:text-neutral-900 active:scale-[0.97] aria-pressed:bg-white aria-pressed:text-neutral-900 aria-pressed:shadow-[0_0_0_1px_rgb(0_0_0/0.05),0_1px_2px_rgb(0_0_0/0.08)]"
        >
          {text}
        </button>
      ))}
    </div>
  );
}

function GroupCard({
  group,
  collapsible,
  open,
  onToggle,
  query,
  selected,
  electionId,
  featured,
  locale,
}: {
  group: SeatGroup;
  collapsible: boolean;
  open: boolean;
  onToggle: (open: boolean, byHand: boolean) => void;
  query: string;
  selected: ConstituencyId | null;
  electionId: ElectionId;
  featured: ReadonlyMap<PartyId, string>;
  locale: Locale;
}) {
  const clicked = useRef(false);
  const count = (
    <span className="text-xs text-neutral-500 tabular-nums">
      {formatNumber(group.seats.length, locale)}
    </span>
  );
  const list = (
    <ul className="px-1 pb-1.5">
      {group.seats.map((outcome) => (
        <li key={outcome.constituency.id}>
          <SeatRow
            outcome={outcome}
            query={query}
            current={outcome.constituency.id === selected}
            electionId={electionId}
            featured={featured}
            locale={locale}
          />
        </li>
      ))}
      {collapsible && group.districtSlug !== null ? (
        <li>
          <Link
            to="/districts/$district"
            params={{ district: group.districtSlug }}
            className="flex min-h-11 items-center px-2.5 text-sm font-medium text-neutral-700 underline decoration-neutral-300 underline-offset-2"
          >
            {labels[locale].seeDistrict(group.label)}
          </Link>
        </li>
      ) : null}
    </ul>
  );
  const card =
    "mb-3 break-inside-avoid scroll-mt-44 rounded-xl bg-white shadow-card ring-neutral-800 transition-shadow duration-700 ease-out data-[flash]:ring-2 data-[flash]:duration-0 sm:mb-4 sm:scroll-mt-32";

  if (collapsible) {
    return (
      <details
        id={groupId(group.key)}
        data-group={group.key}
        open={open}
        onToggle={(event) => {
          onToggle(event.currentTarget.open, clicked.current);
          clicked.current = false;
        }}
        className={`group ${card}`}
      >
        <summary
          onClick={() => {
            clicked.current = true;
          }}
          className="flex min-h-12 cursor-pointer list-none items-center gap-2 px-3.5 [&::-webkit-details-marker]:hidden"
        >
          <h2 className="flex-1 text-[13px] font-bold">{group.label}</h2>
          {count}
          <svg
            className="text-neutral-500 transition-transform duration-200 ease-out-strong group-open:rotate-180"
            width="16"
            height="16"
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden
          >
            <path
              d="M4 6l4 4 4-4"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </summary>
        {list}
      </details>
    );
  }

  return (
    <section id={groupId(group.key)} data-group={group.key} className={card}>
      <header className="flex items-baseline justify-between px-3.5 pt-3 pb-1.5">
        <h2 className="text-[13px] font-bold">
          {group.districtSlug === null ? (
            group.label
          ) : (
            <Link
              to="/districts/$district"
              params={{ district: group.districtSlug }}
              className="underline decoration-neutral-300 underline-offset-2 hover:decoration-neutral-800"
            >
              {group.label}
            </Link>
          )}
        </h2>
        {count}
      </header>
      {list}
    </section>
  );
}

function SeatRow({
  outcome,
  query,
  current,
  electionId,
  featured,
  locale,
}: {
  outcome: ConstituencyOutcome;
  query: string;
  current: boolean;
  electionId: ElectionId;
  featured: ReadonlyMap<PartyId, string>;
  locale: Locale;
}) {
  const L = labels[locale];
  const { constituency, winner } = outcome;
  const reservation = constituency.reservation;
  return (
    <Link
      from="/"
      to="/"
      search={(prev) => ({ ...prev, election: electionId, seat: constituency.id })}
      resetScroll={false}
      data-seat={constituency.id}
      aria-current={current || undefined}
      className="flex min-h-11 flex-wrap items-center gap-x-2.5 rounded-lg px-2.5 py-1 md:min-h-9 transition-colors duration-100 ease-out hover:bg-neutral-100 active:bg-neutral-200/70 aria-[current]:bg-neutral-100"
    >
      <span className="w-7 shrink-0 text-xs text-neutral-600 tabular-nums">
        {formatNumber(constituency.number, locale)}
      </span>
      <span className="max-w-[calc(100%-2.375rem)] flex-auto break-words font-medium text-neutral-900">
        <Highlight text={displayName(constituency.name, locale)} query={query} />
      </span>
      {reservation === "SC" || reservation === "ST" ? (
        <span
          title={L.reserved[reservation]}
          className="shrink-0 rounded bg-neutral-100 px-1.5 py-px text-[11px] font-semibold text-neutral-600"
        >
          {L.reservedShort[reservation]}
        </span>
      ) : null}
      {outcome.isVacant ? <VacantTag locale={locale} /> : null}
      {winner !== null ? (
        <span
          className="ml-auto flex shrink-0 items-center gap-1.5 text-xs text-neutral-600"
          title={`${L.winner}: ${
            winner.party !== null ? partyText(winner.party, locale) : L.independent
          }${winner.symbol !== null ? ` · ${L.symbol}: ${winner.symbol}` : ""}`}
        >
          <span
            aria-hidden
            className="size-2 rounded-full"
            style={{ backgroundColor: partyColor(outcome, featured) }}
          />
          <span className="max-w-[7rem] truncate">
            {winner.party === null
              ? L.independentShort
              : (winner.party.abbreviation ?? displayName(winner.party.name, locale))}
          </span>
          {winner.symbol !== null && !outcome.isVacant ? <SymbolMark name={winner.symbol} /> : null}
        </span>
      ) : null}
    </Link>
  );
}

function SymbolMark({ name }: { name: string }) {
  const url = symbolImageUrl(name);
  return (
    <span aria-hidden className="flex h-5 w-6 shrink-0 items-center justify-center">
      {url !== null ? (
        <img src={url} alt="" loading="lazy" decoding="async" className="max-h-full max-w-full" />
      ) : null}
    </span>
  );
}

function Highlight({ text, query }: { text: string; query: string }): ReactNode {
  if (query === "" || /^\d+$/.test(query)) return text;
  const index = text.toLowerCase().indexOf(query);
  if (index < 0) return text;
  return (
    <>
      {text.slice(0, index)}
      <mark className="rounded-sm bg-amber-200/70 text-inherit">
        {text.slice(index, index + query.length)}
      </mark>
      {text.slice(index + query.length)}
    </>
  );
}
