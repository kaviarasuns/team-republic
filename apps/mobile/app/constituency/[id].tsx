import { LegendList } from "@legendapp/list/react-native";
import {
  constituencyResultAtom,
  formatDate,
  formatNumber,
  formatPercent,
  labels,
  partyText,
} from "@team-republic/client";
import type {
  ConstituencyId,
  LaterByeElection,
  ResultRow,
  SeatVacancy,
} from "@team-republic/contracts";
import { Link, useLocalSearchParams } from "expo-router";
import { useMemo } from "react";
import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AsyncResultView, useAsyncResult } from "../../src/async-result";
import { CandidateAvatar } from "../../src/candidate-avatar";
import { displayName, reservationLabel } from "../../src/display-name";
import { useLocale } from "../../src/locale-context";
import { SourceLink } from "../../src/source-link";

const partyLine = (row: ResultRow, locale: "en" | "ta"): string => {
  if (row.party === null) {
    return labels[locale].independent;
  }
  return partyText(row.party, locale);
};

const CandidateRow = ({
  row,
  locale,
}: {
  readonly row: ResultRow;
  readonly locale: "en" | "ta";
}) => (
  <View className="mb-3 rounded-xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900">
    <Link asChild href={`/candidate/${row.candidateId}`}>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={[
          displayName(row.name, locale),
          partyLine(row, locale),
          ...(row.isWinner ? [labels[locale].winner] : []),
        ].join(", ")}
        accessibilityHint={labels[locale].openProfile}
        className="-m-2 flex-row items-start justify-between gap-3 rounded-lg p-2 active:bg-neutral-100 dark:active:bg-neutral-800"
      >
        <CandidateAvatar locale={locale} name={row.name} photo={row.photo} size="sm" />
        <View className="flex-1">
          <Text className="text-xs text-neutral-500 dark:text-neutral-400">{row.rank}</Text>
          <Text className="text-lg font-medium text-neutral-900 dark:text-neutral-100">
            {displayName(row.name, locale)}
          </Text>
          <Text className="mt-1 text-sm text-neutral-700 dark:text-neutral-300">
            {partyLine(row, locale)}
          </Text>
        </View>
        {row.isWinner ? (
          <View className="rounded-md border border-neutral-400 px-2 py-1 dark:border-neutral-500">
            <Text className="text-xs font-medium text-neutral-800 dark:text-neutral-200">
              {labels[locale].winner}
            </Text>
          </View>
        ) : null}
      </Pressable>
    </Link>
    <View className="mt-3 flex-row flex-wrap items-center gap-x-4 gap-y-1">
      <SourceLink
        accessibilityLabel={labels[locale].votes}
        className="text-base text-neutral-900 underline dark:text-neutral-100"
        source={row.source}
      >
        {`${labels[locale].votes}: ${formatNumber(row.totalVotes, locale)}`}
      </SourceLink>
      <SourceLink
        accessibilityLabel={labels[locale].voteShare}
        className="text-base text-neutral-900 underline dark:text-neutral-100"
        source={row.source}
      >
        {`${labels[locale].voteShare}: ${formatPercent(row.voteShare, locale)}`}
      </SourceLink>
    </View>
    <View className="mt-2 h-2 overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-700">
      <View
        className="h-full rounded-full bg-neutral-500 dark:bg-neutral-400"
        style={{ width: `${Math.min(100, Math.max(0, row.voteShare))}%` }}
      />
    </View>
  </View>
);

const VacancyNotice = ({
  vacancy,
  locale,
}: {
  readonly vacancy: SeatVacancy;
  readonly locale: "en" | "ta";
}) => {
  const L = labels[locale];
  const checked = L.vacancyChecked(formatDate(vacancy.check.checkedAt, locale));
  return (
    <View className="mt-3 rounded-xl border border-amber-300 bg-amber-50 p-3 dark:border-amber-700 dark:bg-amber-950">
      <Text className="text-sm font-medium text-neutral-900 dark:text-neutral-100">
        {L.seatIsVacant(vacancy.member, vacancy.reason)}
      </Text>
      <SourceLink
        accessibilityLabel={checked}
        className="mt-1 text-xs text-neutral-700 underline dark:text-neutral-300"
        source={vacancy.check.source}
      >
        {checked}
      </SourceLink>
    </View>
  );
};

const LaterByeElections = ({
  entries,
  isVacant,
  locale,
}: {
  readonly entries: ReadonlyArray<LaterByeElection>;
  readonly isVacant: boolean;
  readonly locale: "en" | "ta";
}) => {
  const L = labels[locale];
  return (
    <View className="mt-3 rounded-xl border border-amber-300 bg-amber-50 p-3 dark:border-amber-700 dark:bg-amber-950">
      <Text className="text-sm text-neutral-900 dark:text-neutral-100">
        {L.replacedByByeElection}
      </Text>
      {entries.map((entry, index) => (
        <Link
          key={entry.election.id}
          href={{ pathname: "/constituency/[id]", params: { id: entry.constituencyId } }}
          className="mt-2 text-sm text-neutral-900 underline dark:text-neutral-100"
        >
          {`${L.byeElection} ${entry.election.year}: ${
            entry.winner === null
              ? L.byeElectionNoWinner
              : `${displayName(entry.winner.name, locale)} (${
                  entry.winner.party === null
                    ? L.independent
                    : partyText(entry.winner.party, locale)
                })`
          }${!isVacant && index === entries.length - 1 && entry.winner !== null ? ` · ${L.restOfTermMember}` : ""}`}
        </Link>
      ))}
    </View>
  );
};

export default function ConstituencyResultScreen() {
  const { locale } = useLocale();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const constituencyId = id as ConstituencyId;
  const resultAtom = useMemo(() => constituencyResultAtom(constituencyId), [constituencyId]);
  const { result, retry } = useAsyncResult(resultAtom);

  return (
    <View className="flex-1 bg-white dark:bg-neutral-950">
      <AsyncResultView locale={locale} result={result} retry={retry}>
        {(data) => {
          const aggregateSource = data.source;
          const reservation = reservationLabel(data.constituency.reservation, locale);

          return (
            <LegendList
              extraData={locale}
              ListFooterComponent={
                aggregateSource ? (
                  <View className="mt-2 gap-3 border-t border-neutral-200 pt-4 dark:border-neutral-800">
                    {data.notaVotes !== null ? (
                      <SourceLink
                        accessibilityLabel={labels[locale].nota}
                        className="text-base text-neutral-900 underline dark:text-neutral-100"
                        source={aggregateSource}
                      >
                        {`${labels[locale].nota}: ${formatNumber(data.notaVotes, locale)}`}
                      </SourceLink>
                    ) : null}
                    <SourceLink
                      accessibilityLabel={labels[locale].totalVotes}
                      className="text-base font-medium text-neutral-900 underline dark:text-neutral-100"
                      source={aggregateSource}
                    >
                      {`${labels[locale].totalVotes}: ${formatNumber(data.totalVotes, locale)}`}
                    </SourceLink>
                    {data.margin !== null ? (
                      <SourceLink
                        accessibilityLabel={labels[locale].margin}
                        className="text-base text-neutral-900 underline dark:text-neutral-100"
                        source={aggregateSource}
                      >
                        {`${labels[locale].margin}: ${formatNumber(data.margin, locale)}`}
                      </SourceLink>
                    ) : null}
                  </View>
                ) : null
              }
              ListHeaderComponent={
                <View className="pb-4">
                  <Text className="text-sm text-neutral-600 dark:text-neutral-400">
                    {displayName(data.election.name, locale)} · {data.election.year}
                  </Text>
                  <Text className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                    {data.constituency.number}
                    {reservation ? ` · ${reservation}` : ""}
                  </Text>
                  <Text className="mt-1 text-2xl font-semibold text-neutral-900 dark:text-neutral-100">
                    {displayName(data.constituency.name, locale)}
                  </Text>
                  {data.vacancy !== null ? (
                    <VacancyNotice vacancy={data.vacancy} locale={locale} />
                  ) : null}
                  {data.laterByeElections.length > 0 ? (
                    <LaterByeElections
                      isVacant={data.vacancy !== null}
                      entries={data.laterByeElections}
                      locale={locale}
                    />
                  ) : null}
                </View>
              }
              contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 16 }}
              data={data.candidates}
              estimatedItemSize={140}
              keyExtractor={(item) => item.candidateId}
              renderItem={({ item }) => <CandidateRow locale={locale} row={item} />}
            />
          );
        }}
      </AsyncResultView>
    </View>
  );
}
