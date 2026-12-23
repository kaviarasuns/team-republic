import { useAtomValue } from "@effect/atom-react";
import {
  electionMapAtom,
  featuredParties,
  formatNumber,
  formatPercent,
  isOnMap,
  labels,
  type LegendRow,
  type Locale,
  type MapLayer,
  marginColor,
  marginLegend,
  marginPercent,
  OTHER_COLOR,
  partyColor,
  partyLegend,
  winnerPartyLabel,
} from "@team-republic/client";
import type {
  ConstituencyOutcome,
  ElectionId,
  ElectionMap,
  PartyId,
} from "@team-republic/contracts";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { Link, router, useLocalSearchParams } from "expo-router";
import { useMemo, useState } from "react";
import {
  Keyboard,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AsyncResultView } from "../src/async-result";
import { displayName, reservationLabel } from "../src/display-name";
import { ExternalLink } from "../src/external-link";
import { useLocale } from "../src/locale-context";
import { type SeatFocus, SeatMap } from "../src/map/seat-map";
import { matchesQuery } from "../src/matches-query";
import { YearPicker } from "../src/year-picker";

const BOUNDARIES_URL = "https://github.com/datameet/maps/tree/master/assembly-constituencies";
const MAX_MATCHES = 8;

const LayerSwitch = ({
  layer,
  onChange,
  locale,
}: {
  readonly layer: MapLayer;
  readonly onChange: (layer: MapLayer) => void;
  readonly locale: Locale;
}) => {
  const L = labels[locale];
  const options: ReadonlyArray<{ readonly value: MapLayer; readonly label: string }> = [
    { value: "party", label: L.layerParty },
    { value: "margin", label: L.layerMargin },
  ];
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={L.colourBy}
      className="mb-3 flex-row gap-1 rounded-xl bg-neutral-100 p-1 dark:bg-neutral-800"
    >
      {options.map((option) => {
        const isSelected = option.value === layer;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ selected: isSelected, checked: isSelected }}
            onPress={() => onChange(option.value)}
            className={
              isSelected
                ? "min-h-11 flex-1 items-center justify-center rounded-lg bg-white px-2 dark:bg-neutral-950"
                : "min-h-11 flex-1 items-center justify-center rounded-lg px-2"
            }
          >
            <Text
              className={
                isSelected
                  ? "text-center text-sm font-medium text-neutral-900 dark:text-neutral-100"
                  : "text-center text-sm text-neutral-700 dark:text-neutral-300"
              }
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
};

const Fact = ({ label, value }: { readonly label: string; readonly value: string }) => (
  <View className="flex-row gap-3 py-0.5">
    <Text className="w-28 text-sm text-neutral-600 dark:text-neutral-400">{label}</Text>
    <Text className="flex-1 text-sm font-medium text-neutral-900 dark:text-neutral-100">
      {value}
    </Text>
  </View>
);

const SEAT_CARD_CLASS =
  "mb-3 rounded-xl border border-neutral-200 bg-neutral-50 px-4 pt-3 dark:border-neutral-800 dark:bg-neutral-900";

const SeatCard = ({
  selected,
  outcome,
  locale,
}: {
  readonly selected: number | null;
  readonly outcome: ConstituencyOutcome | null;
  readonly locale: Locale;
}) => {
  const L = labels[locale];
  if (selected === null) {
    return (
      <Text className="mb-3 text-sm text-neutral-600 dark:text-neutral-400">{L.pickSeat}</Text>
    );
  }
  if (outcome === null) {
    return (
      <View accessibilityLiveRegion="polite" className={SEAT_CARD_CLASS}>
        <Text className="text-xs text-neutral-500 dark:text-neutral-400">
          {formatNumber(selected, locale)}
        </Text>
        <Text className="pb-3 text-sm text-neutral-700 dark:text-neutral-300">{L.noResult}</Text>
      </View>
    );
  }
  const { constituency, winner } = outcome;
  const reservation = reservationLabel(constituency.reservation, locale);
  return (
    <View accessibilityLiveRegion="polite" className={SEAT_CARD_CLASS}>
      <Text className="text-xs text-neutral-500 dark:text-neutral-400">
        {formatNumber(constituency.number, locale)}
        {reservation === null ? "" : ` · ${reservation}`}
      </Text>
      <Text className="mb-1 text-lg font-semibold text-neutral-900 dark:text-neutral-100">
        {displayName(constituency.name, locale)}
      </Text>
      {winner === null ? (
        <Text className="text-sm text-neutral-700 dark:text-neutral-300">{L.noResult}</Text>
      ) : (
        <>
          <Fact label={L.winner} value={displayName(winner.name, locale)} />
          <Fact label={L.party} value={winnerPartyLabel(outcome, locale)} />
          <Fact
            label={L.votes}
            value={`${formatNumber(winner.totalVotes, locale)} (${formatPercent(winner.voteShare, locale)})`}
          />
          {outcome.margin !== null && outcome.marginShare !== null ? (
            <Fact
              label={L.margin}
              value={`${formatNumber(outcome.margin, locale)} (${marginPercent(outcome, locale)})`}
            />
          ) : null}
        </>
      )}
      <Link asChild href={`/constituency/${constituency.id}`}>
        <Pressable
          accessibilityRole="link"
          className="min-h-11 justify-center self-start active:opacity-70"
        >
          <Text className="text-sm font-medium text-neutral-900 underline dark:text-neutral-100">
            {L.fullResult} →
          </Text>
        </Pressable>
      </Link>
    </View>
  );
};

const Swatch = ({ color }: { readonly color: string }) => (
  <View className="h-3.5 w-3.5 rounded-sm" style={{ backgroundColor: color }} />
);

const Legend = ({
  rows,
  layer,
  locale,
}: {
  readonly rows: ReadonlyArray<LegendRow>;
  readonly layer: MapLayer;
  readonly locale: Locale;
}) => {
  const L = labels[locale];
  return (
    <View className="mb-3">
      <View className="flex-row justify-between pb-1">
        <Text className="text-sm font-medium text-neutral-700 dark:text-neutral-300">
          {layer === "party" ? L.layerParty : L.layerMargin}
        </Text>
        <Text className="text-sm font-medium text-neutral-700 dark:text-neutral-300">
          {L.seatsWon}
        </Text>
      </View>
      {rows.map((row) => (
        <View
          key={row.key}
          accessible
          className="flex-row items-center gap-2 border-t border-neutral-100 py-1.5 dark:border-neutral-800"
        >
          <Swatch color={row.color} />
          <Text className="flex-1 text-sm text-neutral-800 dark:text-neutral-200">{row.label}</Text>
          <Text className="text-sm tabular-nums text-neutral-900 dark:text-neutral-100">
            {formatNumber(row.seats, locale)}
          </Text>
        </View>
      ))}
      {layer === "party" ? (
        <View className="flex-row items-center gap-2 pt-1">
          <Swatch color={OTHER_COLOR} />
          <Text className="flex-1 text-xs text-neutral-600 dark:text-neutral-400">
            {L.otherParties}
          </Text>
        </View>
      ) : null}
    </View>
  );
};

const Matches = ({
  outcomes,
  onPick,
  locale,
}: {
  readonly outcomes: ReadonlyArray<ConstituencyOutcome>;
  readonly onPick: (ac: number) => void;
  readonly locale: Locale;
}) => (
  <ScrollView
    keyboardShouldPersistTaps="handled"
    className="absolute inset-0 bg-white px-4 dark:bg-neutral-950"
  >
    {outcomes.length === 0 ? (
      <Text className="py-4 text-base text-neutral-700 dark:text-neutral-300">
        {labels[locale].noSearchResults}
      </Text>
    ) : (
      outcomes.map(({ constituency }) => (
        <Pressable
          key={constituency.id}
          accessibilityRole="button"
          onPress={() => onPick(constituency.number)}
          className="min-h-12 flex-row items-center gap-3 border-b border-neutral-100 active:bg-neutral-100 dark:border-neutral-800 dark:active:bg-neutral-800"
        >
          <Text className="w-9 text-sm tabular-nums text-neutral-500 dark:text-neutral-400">
            {formatNumber(constituency.number, locale)}
          </Text>
          <Text className="flex-1 text-base text-neutral-900 dark:text-neutral-100">
            {displayName(constituency.name, locale)}
          </Text>
        </Pressable>
      ))
    )}
  </ScrollView>
);

const ResultPanel = ({
  data,
  selected,
  layer,
  onLayerChange,
  featured,
  locale,
}: {
  readonly data: ElectionMap;
  readonly selected: number | null;
  readonly layer: MapLayer;
  readonly onLayerChange: (layer: MapLayer) => void;
  readonly featured: ReadonlyMap<PartyId, string>;
  readonly locale: Locale;
}) => {
  const L = labels[locale];
  const insets = useSafeAreaInsets();
  if (!isOnMap(data.election)) {
    return (
      <Text className="p-4 text-base text-neutral-700 dark:text-neutral-300">
        {data.election.kind === "general" ? L.mapUnavailable : L.mapByeElection}
      </Text>
    );
  }
  const outcome = data.constituencies.find((item) => item.constituency.number === selected) ?? null;
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 16 }}
    >
      <SeatCard selected={selected} outcome={outcome} locale={locale} />
      <LayerSwitch layer={layer} onChange={onLayerChange} locale={locale} />
      <Legend
        rows={
          layer === "party"
            ? partyLegend(data.constituencies, featured, locale)
            : marginLegend(data.constituencies, locale)
        }
        layer={layer}
        locale={locale}
      />
      <ExternalLink
        url={BOUNDARIES_URL}
        className="text-xs text-neutral-600 underline dark:text-neutral-400"
      >
        {`${L.boundaries}: DataMeet (CC BY 2.5 IN)`}
      </ExternalLink>
      <Text className="text-xs text-neutral-600 dark:text-neutral-400">
        {`${L.results}: Election Commission of India`}
      </Text>
    </ScrollView>
  );
};

export default function MapScreen() {
  const { locale } = useLocale();
  const L = labels[locale];
  const params = useLocalSearchParams<{ election?: string }>();
  const election =
    typeof params.election === "string" && params.election !== ""
      ? (params.election as ElectionId)
      : undefined;
  const mapAtom = useMemo(() => electionMapAtom(election), [election]);
  const result = useAtomValue(mapAtom);
  const data = AsyncResult.isSuccess(result) && !result.waiting ? result.value : null;

  const { width, height } = useWindowDimensions();
  const isLandscape = width > height;
  const [layer, setLayer] = useState<MapLayer>("party");
  const [selected, setSelected] = useState<number | null>(null);
  const [focus, setFocus] = useState<SeatFocus | null>(null);
  const [query, setQuery] = useState("");

  const outcomes = useMemo(
    () => (data !== null && isOnMap(data.election) ? data.constituencies : []),
    [data],
  );
  const featured = useMemo(() => featuredParties(data?.partySeatTotals ?? []), [data]);
  const fills = useMemo(
    () =>
      new Map(
        outcomes.map((outcome) => [
          outcome.constituency.number,
          layer === "party" ? partyColor(outcome, featured) : marginColor(outcome),
        ]),
      ),
    [outcomes, featured, layer],
  );

  const select = (ac: number | null) => {
    setSelected(ac);
    Keyboard.dismiss();
  };
  const pick = (ac: number) => {
    select(ac);
    setFocus((previous) => ({ ac, key: (previous?.key ?? 0) + 1 }));
    setQuery("");
  };

  return (
    <View className="flex-1 bg-white dark:bg-neutral-950">
      <View className={isLandscape ? "flex-row items-end gap-4 px-4 pt-3" : "px-4 pt-3"}>
        <View className={isLandscape ? "shrink" : ""}>
          <YearPicker
            selected={election ?? null}
            onSelect={(next) => {
              Keyboard.dismiss();
              router.setParams({ election: next });
            }}
            locale={locale}
            include={isOnMap}
          />
        </View>
        <TextInput
          accessibilityLabel={L.search}
          autoCorrect={false}
          className={`mb-3 min-h-12 rounded-xl border border-neutral-300 bg-neutral-50 px-4 text-base text-neutral-900 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100 ${isLandscape ? "flex-1" : ""}`}
          onChangeText={setQuery}
          placeholder={L.search}
          placeholderTextColorClassName="accent-neutral-500 dark:accent-neutral-400"
          value={query}
        />
      </View>
      <View className={isLandscape ? "flex-1 flex-row" : "flex-1"}>
        <View style={{ flex: 5 }}>
          <SeatMap
            fills={fills}
            selected={selected}
            focus={focus}
            onSelect={select}
            locale={locale}
          />
        </View>
        <View
          style={{ flex: 4 }}
          className={`border-neutral-200 dark:border-neutral-800 ${isLandscape ? "border-l" : "border-t"}`}
        >
          <AsyncResultView locale={locale} result={result}>
            {(value) => (
              <ResultPanel
                data={value}
                selected={selected}
                layer={layer}
                onLayerChange={setLayer}
                featured={featured}
                locale={locale}
              />
            )}
          </AsyncResultView>
        </View>
        {query.trim() === "" || data === null ? null : (
          <Matches
            outcomes={outcomes
              .filter((item) => matchesQuery(item.constituency, query, locale))
              .slice(0, MAX_MATCHES)}
            onPick={pick}
            locale={locale}
          />
        )}
      </View>
    </View>
  );
}
