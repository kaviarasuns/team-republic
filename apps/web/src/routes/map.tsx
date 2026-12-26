import { useAtomValue } from "@effect/atom-react";
import {
  changeColor,
  changeLegend,
  type ComparedYears,
  electionsAtom,
  featuredParties,
  formatNumber,
  formatPercent,
  hasEarlierMapElection,
  isOnMap,
  labels,
  latestElectionMapAtom,
  lokSabhaElectionsAtom,
  lokSabhaFeaturedParties,
  type LegendRow,
  type Locale,
  localizedName,
  type MapLayer,
  marginColor,
  marginLegend,
  marginPercent,
  OTHER_COLOR,
  partyColor,
  partyLegend,
  shownElectionMapAtom,
  voteShareChangeAtom,
  winnerPartyLabel,
} from "@team-republic/client";
import type {
  ConstituencyOutcome,
  ConstituencySummary,
  Election,
  ElectionId,
  House,
  PartyId,
} from "@team-republic/contracts";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import * as Atom from "effect/reactivity/Atom";
import { type ReactNode, useId, useMemo, useRef, useState } from "react";
import { ElectionMap, type SeatHover } from "../components/election-map.tsx";
import { VacantTag } from "../components/vacant-tag.tsx";
import {
  BiggestChanges,
  type Comparison,
  ComparisonNote,
  PartyPicker,
  SeatChangeCard,
  SeatChangeSummary,
} from "../components/vote-share-change.tsx";
import { AsyncResultView, LoadFailed } from "../lib/async-result-view.tsx";
import { BOUNDARIES_SOURCE, seatShapesAtom } from "../lib/boundaries.ts";
import { useLocale } from "../lib/locale.tsx";
import { displayName } from "../lib/names.ts";
import { useElectionTitle, usePageTitle } from "../lib/page-title.ts";
import { seatPage } from "../lib/seat-page.ts";
import { useRetry } from "../lib/use-retry.ts";

type WebMapLayer = MapLayer | "change";

interface SeatSummary {
  readonly constituency: ConstituencySummary;
  readonly summary: ReactNode;
}

export interface MapSearch {
  readonly election?: ElectionId | undefined;
  readonly layer?: WebMapLayer | undefined;
  readonly party?: PartyId | undefined;
  readonly seat?: number | undefined;
}

export const Route = createFileRoute("/map")({
  validateSearch: (search: Record<string, unknown>): MapSearch => {
    const result: {
      election?: ElectionId;
      layer?: WebMapLayer;
      party?: PartyId;
      seat?: number;
    } = {};
    if (typeof search.election === "string" && search.election !== "") {
      result.election = search.election as ElectionId;
    }
    if (search.layer === "margin" || search.layer === "change") result.layer = search.layer;
    if (typeof search.party === "string" && search.party !== "") {
      result.party = search.party as PartyId;
    }
    const seat = Number(search.seat);
    if (Number.isInteger(seat) && seat > 0) result.seat = seat;
    return result;
  },
  loaderDeps: ({ search }) => ({ election: search.election }),
  loader: ({ context, deps }) =>
    context.startLoading(
      deps.election === undefined ? latestElectionMapAtom : shownElectionMapAtom(deps.election),
      electionsAtom,
      lokSabhaElectionsAtom,
      ...(deps.election === undefined ? [seatShapesAtom("assembly")] : []),
    ),
  component: MapPage,
});

const nothingAskedAtom = Atom.make(AsyncResult.initial());

function MapPage() {
  const { locale } = useLocale();
  const L = labels[locale];
  const search = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const update = (next: Partial<MapSearch>, replace = false) =>
    void navigate({ search: (previous) => ({ ...previous, ...next }), replace });

  const mapAtom =
    search.election === undefined ? latestElectionMapAtom : shownElectionMapAtom(search.election);
  const result = useAtomValue(mapAtom);
  const retry = useRetry(mapAtom, electionsAtom, lokSabhaElectionsAtom);
  const data = AsyncResult.isSuccess(result) ? result.value : null;
  const electionTitle = useElectionTitle();
  usePageTitle(L.map, data === null ? null : electionTitle(data.election));
  const onMap = data !== null && isOnMap(data.election);

  const elections = useAtomValue(electionsAtom);
  const lokSabhaResult = useAtomValue(lokSabhaElectionsAtom);
  const lokSabha = AsyncResult.isSuccess(lokSabhaResult) ? lokSabhaResult.value : null;
  const house = houseOf(search.election, data?.election ?? null, lokSabha?.elections ?? []);
  const elsewhere: Readonly<Record<House, ElectionId | null | undefined>> = {
    assembly: undefined,
    lok_sabha: lokSabha?.currentElectionId ?? lokSabha?.elections[0]?.id ?? null,
  };
  const houseElections =
    house === "lok_sabha"
      ? lokSabha?.elections
      : AsyncResult.isSuccess(elections)
        ? elections.value.elections
        : undefined;
  const isFirstOnMap =
    onMap && houseElections !== undefined && !hasEarlierMapElection(houseElections, data.election);
  const canCompare = onMap && houseElections !== undefined && !isFirstOnMap;
  const requested = search.layer ?? "party";
  const layer: WebMapLayer = requested === "change" && !canCompare ? "party" : requested;
  const comparedElection = layer === "change" ? data?.election.id : undefined;
  const changeAtom = useMemo(
    () =>
      comparedElection === undefined
        ? nothingAskedAtom
        : voteShareChangeAtom(comparedElection, search.party),
    [comparedElection, search.party],
  );
  const changeResult = useAtomValue(changeAtom);
  const retryChange = useRetry(changeAtom);
  const comparison = AsyncResult.isSuccess(changeResult) ? changeResult.value.comparison : null;
  const [picker, setPicker] = useState<{ election: ElectionId; comparison: Comparison } | null>(
    null,
  );
  if (comparison !== null && comparedElection !== undefined && picker?.comparison !== comparison) {
    setPicker({ election: comparedElection, comparison });
  }
  const choices =
    picker !== null && picker.election === comparedElection ? picker.comparison : null;
  const chosenParty =
    choices?.parties.find((party) => party.id === search.party) ??
    comparison?.party ??
    choices?.party;
  const years: ComparedYears = {
    current: data?.election.year ?? 0,
    previous: comparison?.previousElection.year ?? 0,
  };

  const shownHouse = house ?? (AsyncResult.isFailure(result) ? "assembly" : null);
  const shapesAtom = shownHouse === null ? nothingAskedAtom : seatShapesAtom(shownHouse);
  const shapes = useAtomValue(shapesAtom);
  const retryShapes = useRetry(shapesAtom);
  const mapRef = useRef<HTMLDivElement>(null);

  const featured = useMemo(() => {
    const assemblySeats = data?.partySeatTotals ?? [];
    return house === "lok_sabha"
      ? lokSabhaFeaturedParties(assemblySeats, lokSabha?.partySeatTotals ?? [])
      : featuredParties(assemblySeats);
  }, [data?.partySeatTotals, house, lokSabha]);
  const bySeat = useMemo(
    () => new Map((data?.constituencies ?? []).map((item) => [item.constituency.number, item])),
    [data],
  );
  const fills = useMemo(() => {
    const colors = new Map<number, string>();
    if (!onMap) return colors;
    if (layer === "change") {
      for (const seat of comparison?.seats ?? []) {
        colors.set(seat.constituency.number, changeColor(seat));
      }
      return colors;
    }
    for (const [number, outcome] of bySeat) {
      colors.set(number, layer === "party" ? partyColor(outcome, featured) : marginColor(outcome));
    }
    return colors;
  }, [bySeat, comparison, featured, layer, onMap]);

  const [hover, setHover] = useState<SeatHover | null>(null);
  const [focus, setFocus] = useState<{ seat: number } | null>(
    search.seat === undefined ? null : { seat: search.seat },
  );
  const changeBySeat = useMemo(
    () => new Map((comparison?.seats ?? []).map((seat) => [seat.constituency.number, seat])),
    [comparison],
  );
  const isKnownSeat = (number: number) =>
    bySeat.has(number) || (layer === "change" && changeBySeat.has(number));
  const selected = search.seat !== undefined && isKnownSeat(search.seat) ? search.seat : null;
  const selectedOutcome = selected === null ? null : (bySeat.get(selected) ?? null);
  const selectSeat = (number: number | null, zoom = false) => {
    update({ seat: number ?? undefined }, true);
    if (zoom && number !== null) {
      setFocus({ seat: number });
      mapRef.current?.focus({ preventScroll: true });
      mapRef.current?.scrollIntoView({ block: "nearest" });
    }
  };

  const summaryOf = (number: number): SeatSummary | null => {
    if (layer === "change") {
      const seat = changeBySeat.get(number);
      if (seat === undefined || comparison === null) return null;
      return {
        constituency: seat.constituency,
        summary: (
          <SeatChangeSummary seat={seat} party={comparison.party} years={years} locale={locale} />
        ),
      };
    }
    const outcome = bySeat.get(number);
    if (outcome === undefined) return null;
    return {
      constituency: outcome.constituency,
      summary: <OutcomeSummary outcome={outcome} locale={locale} />,
    };
  };
  const hoveredSeat = hover === null ? null : summaryOf(hover.seat);
  const selectedSeat = selected === null ? null : summaryOf(selected);

  return (
    <div className="flex min-h-full flex-col lg:h-full lg:flex-row">
      <section className="flex h-[64dvh] min-h-88 shrink-0 flex-col bg-[#fcfcfb] lg:order-2 lg:h-full lg:flex-1">
        <div className="relative min-h-0 flex-1">
          <AsyncResultView
            result={shapes}
            retry={retryShapes}
            locale={locale}
            onSuccess={(loaded) => (
              <ElectionMap
                key={house}
                ref={mapRef}
                shapes={loaded}
                fills={fills}
                selected={selected}
                focus={focus}
                onSelect={(number) => selectSeat(number)}
                onHover={setHover}
                locale={locale}
              />
            )}
          />
          {hover === null || hoveredSeat === null ? null : (
            <SeatTooltip constituency={hoveredSeat.constituency} hover={hover} locale={locale}>
              {hoveredSeat.summary}
            </SeatTooltip>
          )}
          <SelectedSeat seat={selectedSeat} house={house} locale={locale} />
          {data !== null && !onMap ? (
            <p className="absolute inset-x-4 top-4 rounded-lg border border-neutral-200 bg-white/95 px-4 py-3 text-sm text-neutral-700 shadow-sm">
              {data.election.kind === "bye"
                ? L.mapByeElection
                : house === "lok_sabha"
                  ? L.lokSabhaMapUnavailable
                  : L.mapUnavailable}
            </p>
          ) : null}
        </div>
        <YearBar
          elections={houseElections ?? []}
          selected={data?.election.id ?? null}
          onSelect={(election) => update({ election, seat: undefined })}
          locale={locale}
        />
        <p className="px-3 py-1.5 text-center text-xs text-neutral-600">
          {L.boundaries}:{" "}
          <a
            href={BOUNDARIES_SOURCE.url}
            target="_blank"
            rel="noopener noreferrer"
            className="underline"
          >
            {BOUNDARIES_SOURCE.name}
          </a>{" "}
          ({BOUNDARIES_SOURCE.licence}) · {L.results}: {L.electionCommission}
        </p>
      </section>

      <aside className="border-neutral-200 bg-white px-4 py-5 lg:order-1 lg:w-96 lg:shrink-0 lg:overflow-y-auto lg:border-r">
        <h1 className="text-2xl font-semibold text-neutral-900">{L.map}</h1>
        <HouseSwitch
          house={house}
          elections={elsewhere}
          onChange={(election) => {
            setFocus(null);
            setHover(null);
            update({ election, seat: undefined, party: undefined });
          }}
          locale={locale}
        />
        {data !== null &&
        (AsyncResult.isFailure(elections) || AsyncResult.isFailure(lokSabhaResult)) ? (
          <LoadFailed className="my-4" retry={retry} locale={locale} />
        ) : null}
        <AsyncResultView
          result={result}
          retry={retry}
          locale={locale}
          onSuccess={(value) => (
            <>
              <p className="mb-4 text-sm text-neutral-600">{electionTitle(value.election)}</p>
              <LayerSwitch
                layer={layer}
                onChange={(next) => update({ layer: next })}
                canCompare={canCompare}
                firstYear={isFirstOnMap ? value.election.year : null}
                locale={locale}
              />
              {layer === "change" && choices !== null && chosenParty !== undefined ? (
                <PartyPicker
                  parties={choices.parties}
                  selected={chosenParty.id}
                  onChange={(party) => update({ party })}
                  locale={locale}
                />
              ) : null}
              {layer === "change" ? (
                <AsyncResultView
                  result={changeResult}
                  retry={retryChange}
                  locale={locale}
                  onSuccess={() =>
                    comparison === null ? null : (
                      <>
                        <ComparisonNote comparison={comparison} years={years} locale={locale} />
                        <SeatChangeCard
                          seat={selected === null ? null : (changeBySeat.get(selected) ?? null)}
                          house={value.election.house}
                          party={comparison.party}
                          years={years}
                          locale={locale}
                        />
                        <Legend
                          rows={changeLegend(comparison.seats, years, locale)}
                          title={L.changeLegendTitle}
                          countTitle={L.seats}
                          locale={locale}
                        />
                        <BiggestChanges comparison={comparison} years={years} locale={locale} />
                      </>
                    )
                  }
                />
              ) : (
                <>
                  <SeatCard
                    outcome={selectedOutcome}
                    house={value.election.house}
                    locale={locale}
                  />
                  <Legend
                    rows={
                      layer === "party"
                        ? partyLegend(value.constituencies, featured, locale)
                        : marginLegend(value.constituencies, locale)
                    }
                    title={layer === "party" ? L.layerParty : L.layerMargin}
                    countTitle={L.seatsWon}
                    note={
                      layer === "party" ? (
                        <p className="mt-2 flex items-center gap-2 text-xs text-neutral-600">
                          <Swatch color={OTHER_COLOR} />
                          {L.otherParties}
                        </p>
                      ) : null
                    }
                    locale={locale}
                  />
                </>
              )}
              <SeatSearch
                constituencies={(comparison?.seats ?? value.constituencies).map(
                  (item) => item.constituency,
                )}
                onPick={(number) => selectSeat(number, true)}
                locale={locale}
              />
            </>
          )}
        />
      </aside>
    </div>
  );
}

const houseOf = (
  asked: ElectionId | undefined,
  shown: Election | null,
  lokSabhaElections: ReadonlyArray<Election>,
): House | null => {
  if (asked === undefined) return "assembly";
  return lokSabhaElections.some((election) => election.id === asked)
    ? "lok_sabha"
    : (shown?.house ?? null);
};

function HouseSwitch({
  house,
  elections,
  onChange,
  locale,
}: {
  house: House | null;
  elections: Readonly<Record<House, ElectionId | null | undefined>>;
  onChange: (election: ElectionId | undefined) => void;
  locale: Locale;
}) {
  const L = labels[locale];
  if (elections.lok_sabha === null) return null;
  return (
    <fieldset className="mt-3 mb-4">
      <legend className="sr-only">{L.mapOf}</legend>
      <div className="grid grid-cols-2 gap-1 rounded-lg bg-neutral-100 p-1">
        {(["assembly", "lok_sabha"] as const).map((option) => (
          <label
            key={option}
            className={`grid min-h-11 cursor-pointer place-items-center rounded-md px-3 py-2 text-center text-sm lg:min-h-0 has-focus-visible:outline-2 has-focus-visible:outline-neutral-900 ${
              house === option
                ? "bg-white font-medium text-neutral-900 shadow-sm"
                : "text-neutral-700 hover:text-neutral-900"
            }`}
          >
            <input
              type="radio"
              name="map-house"
              value={option}
              checked={house === option}
              onChange={() => onChange(elections[option] ?? undefined)}
              className="sr-only"
            />
            {L.houses[option]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function YearBar({
  elections,
  selected,
  onSelect,
  locale,
}: {
  elections: ReadonlyArray<Election>;
  selected: ElectionId | null;
  onSelect: (electionId: ElectionId) => void;
  locale: Locale;
}) {
  const years = elections.filter(isOnMap).sort((a, b) => a.year - b.year);
  if (years.length === 0) return null;

  return (
    <div className="flex justify-center px-3">
      <div
        role="group"
        aria-label={labels[locale].electionYear}
        className="flex max-w-full items-center gap-1 overflow-x-auto rounded-full border border-neutral-200 bg-white/95 p-1 shadow-md"
      >
        {years.map((election) => {
          const isSelected = election.id === selected;
          return (
            <button
              key={election.id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onSelect(election.id)}
              className={
                isSelected
                  ? "min-h-11 rounded-full bg-neutral-900 px-4 text-sm font-medium text-white"
                  : "min-h-11 rounded-full px-4 text-sm text-neutral-800 hover:bg-neutral-100"
              }
            >
              {election.year}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function LayerSwitch({
  layer,
  onChange,
  canCompare,
  firstYear,
  locale,
}: {
  layer: WebMapLayer;
  onChange: (layer: WebMapLayer) => void;
  canCompare: boolean;
  firstYear: number | null;
  locale: Locale;
}) {
  const L = labels[locale];
  const reasonId = useId();
  const options: ReadonlyArray<{ value: WebMapLayer; label: string; isDisabled: boolean }> = [
    { value: "party", label: L.layerParty, isDisabled: false },
    { value: "margin", label: L.layerMargin, isDisabled: false },
    { value: "change", label: L.layerChange, isDisabled: !canCompare },
  ];
  const optionStyle = (option: (typeof options)[number]) => {
    if (option.isDisabled) return "cursor-not-allowed text-neutral-500";
    return layer === option.value
      ? "cursor-pointer bg-white font-medium text-neutral-900 shadow-sm"
      : "cursor-pointer text-neutral-700 hover:text-neutral-900";
  };
  return (
    <fieldset className="mb-5">
      <legend className="mb-2 text-sm font-medium text-neutral-700">{L.colourBy}</legend>
      <div className="grid grid-cols-2 gap-1 rounded-lg bg-neutral-100 p-1">
        {options.map((option) => (
          <label
            key={option.value}
            className={`grid min-h-11 place-items-center rounded-md px-3 py-2 text-center text-sm lg:min-h-0 last:odd:col-span-2 has-focus-visible:outline-2 has-focus-visible:outline-neutral-900 ${optionStyle(option)}`}
          >
            <input
              type="radio"
              name="map-layer"
              value={option.value}
              checked={layer === option.value}
              onChange={() => onChange(option.value)}
              disabled={option.isDisabled}
              aria-describedby={option.isDisabled && firstYear !== null ? reasonId : undefined}
              className="sr-only"
            />
            {option.label}
          </label>
        ))}
      </div>
      {firstYear === null ? null : (
        <p id={reasonId} className="mt-2 text-xs text-neutral-600">
          {L.changeUnavailable(firstYear)}
        </p>
      )}
    </fieldset>
  );
}

function Swatch({ color }: { color: string }) {
  return (
    <span
      aria-hidden="true"
      className="inline-block size-3.5 shrink-0 rounded-sm"
      style={{ backgroundColor: color }}
    />
  );
}

function Legend({
  rows,
  title,
  countTitle,
  note = null,
  locale,
}: {
  rows: ReadonlyArray<LegendRow>;
  title: string;
  countTitle: string;
  note?: ReactNode;
  locale: Locale;
}) {
  return (
    <section className="mb-5">
      <h2 className="mb-2 flex justify-between text-sm font-medium text-neutral-700">
        <span>{title}</span>
        <span>{countTitle}</span>
      </h2>
      <ul className="divide-y divide-neutral-100 rounded-lg border border-neutral-200">
        {rows.map((row) => (
          <li key={row.key} className="flex items-center gap-2 px-3 py-1.5 text-sm">
            <Swatch color={row.color} />
            <span className="min-w-0 flex-1 break-words text-neutral-800">{row.label}</span>
            <span className="font-mono tabular-nums text-neutral-900">
              {formatNumber(row.seats, locale)}
            </span>
          </li>
        ))}
      </ul>
      {note}
    </section>
  );
}

function SeatCard({
  outcome,
  house,
  locale,
}: {
  outcome: ConstituencyOutcome | null;
  house: House;
  locale: Locale;
}) {
  const L = labels[locale];
  if (outcome === null) {
    return (
      <p className="mb-5 rounded-lg border border-dashed border-neutral-300 px-4 py-3 text-sm text-neutral-600">
        {L.pickSeat}
      </p>
    );
  }
  const { constituency, winner } = outcome;
  const reservation = constituency.reservation;
  return (
    <section className="mb-5 rounded-lg border border-neutral-200 bg-neutral-50 px-4 py-3">
      <p className="text-xs text-neutral-600">
        {formatNumber(constituency.number, locale)}
        {reservation !== null ? ` · ${L.reserved[reservation]}` : ""}
      </p>
      <h2 className="flex items-center gap-2 text-lg font-semibold text-neutral-900">
        {displayName(constituency.name, locale)}
        {outcome.isVacant ? <VacantTag locale={locale} /> : null}
      </h2>
      {winner === null ? (
        <p className="mt-1 text-sm text-neutral-700">{L.noResult}</p>
      ) : (
        <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
          <dt className="text-neutral-600">{L.winner}</dt>
          <dd className="font-medium text-neutral-900">{displayName(winner.name, locale)}</dd>
          <dt className="text-neutral-600">{L.party}</dt>
          <dd className="text-neutral-900">{winnerPartyLabel(outcome, locale)}</dd>
          <dt className="text-neutral-600">{L.votes}</dt>
          <dd className="tabular-nums text-neutral-900">
            {formatNumber(winner.totalVotes, locale)} ({formatPercent(winner.voteShare, locale)})
          </dd>
          {outcome.margin !== null && outcome.marginShare !== null ? (
            <>
              <dt className="text-neutral-600">{L.margin}</dt>
              <dd className="tabular-nums text-neutral-900">
                {formatNumber(outcome.margin, locale)} ({marginPercent(outcome, locale)})
              </dd>
            </>
          ) : null}
        </dl>
      )}
      <Link
        to={seatPage(house)}
        params={{ constituencyId: constituency.id }}
        className="mt-1 inline-flex min-h-11 items-center text-sm font-medium text-neutral-900 underline decoration-neutral-400 underline-offset-2 hover:decoration-neutral-900"
      >
        {L.fullResult} →
      </Link>
    </section>
  );
}

function SeatSearch({
  constituencies,
  onPick,
  locale,
}: {
  constituencies: ReadonlyArray<ConstituencySummary>;
  onPick: (number: number) => void;
  locale: Locale;
}) {
  const L = labels[locale];
  const id = useId();
  const [query, setQuery] = useState("");
  const normalized = query.trim().toLowerCase();
  const matches =
    normalized === ""
      ? []
      : constituencies
          .filter((constituency) => {
            const name = localizedName(constituency.name, locale)?.toLowerCase() ?? "";
            const en = constituency.name.en?.toLowerCase() ?? "";
            return (
              String(constituency.number) === normalized ||
              name.includes(normalized) ||
              en.includes(normalized)
            );
          })
          .slice(0, 8);

  return (
    <section className="mb-2">
      <label htmlFor={id} className="mb-2 block text-sm font-medium text-neutral-700">
        {L.search}
      </label>
      <input
        id={id}
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder={L.search}
        autoComplete="off"
        className="h-11 w-full rounded-lg border border-neutral-300 bg-white px-3 text-base shadow-sm"
      />
      {normalized !== "" ? (
        matches.length === 0 ? (
          <p className="mt-2 text-sm text-neutral-600" role="status">
            {L.noSearchResults}
          </p>
        ) : (
          <ul className="mt-2 divide-y divide-neutral-100 rounded-lg border border-neutral-200">
            {matches.map((constituency) => (
              <li key={constituency.id}>
                <button
                  type="button"
                  onClick={() => {
                    onPick(constituency.number);
                    setQuery("");
                  }}
                  className="flex min-h-11 w-full items-center gap-3 px-3 py-2 text-left text-sm hover:bg-neutral-50"
                >
                  <span className="w-8 shrink-0 font-mono text-neutral-600">
                    {formatNumber(constituency.number, locale)}
                  </span>
                  <span className="text-neutral-900">{displayName(constituency.name, locale)}</span>
                </button>
              </li>
            ))}
          </ul>
        )
      ) : null}
    </section>
  );
}

function SelectedSeat({
  seat,
  house,
  locale,
}: {
  seat: SeatSummary | null;
  house: House | null;
  locale: Locale;
}) {
  return (
    <div
      className={`absolute right-2 bottom-2 max-w-[calc(100%-4.5rem)] sm:max-w-80 rounded-lg bg-white px-3 py-2 text-sm shadow-md lg:sr-only ${
        seat === null ? "sr-only" : ""
      }`}
    >
      <div role="status">
        {seat === null ? null : (
          <>
            <p className="font-medium text-neutral-900">
              {formatNumber(seat.constituency.number, locale)} ·{" "}
              {displayName(seat.constituency.name, locale)}
            </p>
            {seat.summary}
          </>
        )}
      </div>
      {seat === null || house === null ? null : (
        <Link
          to={seatPage(house)}
          params={{ constituencyId: seat.constituency.id }}
          className="flex min-h-11 items-center font-medium text-neutral-900 underline decoration-neutral-400 underline-offset-2 lg:hidden"
        >
          {labels[locale].fullResult} →
        </Link>
      )}
    </div>
  );
}

function SeatTooltip({
  constituency,
  hover,
  locale,
  children,
}: {
  constituency: ConstituencySummary;
  hover: SeatHover;
  locale: Locale;
  children: ReactNode;
}) {
  return (
    <div
      className="pointer-events-none absolute z-10 hidden max-w-64 -translate-x-1/2 -translate-y-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm shadow-md [@media(hover:hover)]:block"
      style={{ left: hover.x, top: hover.y - 12 }}
    >
      <p className="font-medium text-neutral-900">
        {formatNumber(constituency.number, locale)} · {displayName(constituency.name, locale)}
      </p>
      {children}
    </div>
  );
}

function OutcomeSummary({ outcome, locale }: { outcome: ConstituencyOutcome; locale: Locale }) {
  return (
    <>
      <p className="text-neutral-700">{winnerPartyLabel(outcome, locale)}</p>
      {outcome.marginShare !== null ? (
        <p className="tabular-nums text-neutral-600">
          {labels[locale].margin}: {marginPercent(outcome, locale)}
        </p>
      ) : null}
    </>
  );
}
