import {
  type AssetComparison,
  barPercent,
  formatNumber,
  labels,
  type Locale,
  partyShort,
} from "@team-republic/client";
import type { DeclaredTotals, Money, ResultRow } from "@team-republic/contracts";
import { Link } from "expo-router";
import type { ComponentRef, Ref } from "react";
import { Pressable, Text, useWindowDimensions, View } from "react-native";

import { displayName } from "./display-name";
import { figuresFitSideBySide } from "./figures-fit";
import { SourceLink } from "./source-link";

const rupeesText = (rupees: number, locale: Locale): string => `₹${formatNumber(rupees, locale)}`;

const Figure = ({
  label,
  money,
  declared,
  largestRupees,
  locale,
}: {
  readonly label: string;
  readonly money: Money | null;
  readonly declared: DeclaredTotals | null;
  readonly largestRupees: number;
  readonly locale: Locale;
}) => {
  const L = labels[locale];
  if (declared === null) {
    return (
      <View
        accessible
        accessibilityLabel={`${label}: ${L.noAffidavit}`}
        className="min-h-11 justify-center"
      >
        <Text className="text-xs text-neutral-600 dark:text-neutral-400">{L.noAffidavit}</Text>
      </View>
    );
  }
  if (money === null) {
    return (
      <SourceLink
        accessibilityLabel={`${label}: ${L.notRead}`}
        className="text-xs text-neutral-600 underline dark:text-neutral-400"
        source={declared.document}
      >
        {L.notRead}
      </SourceLink>
    );
  }
  const amount = rupeesText(money.rupees, locale);
  const page = money.source.page === null ? null : L.page(money.source.page);
  return (
    <>
      <SourceLink
        accessibilityLabel={`${label}: ${amount}${page === null ? "" : `, ${page}`}`}
        className="text-base text-neutral-900 underline dark:text-neutral-100"
        source={money.source}
      >
        {page === null ? amount : `${amount}\n(${page})`}
      </SourceLink>
      <View className="h-1.5 overflow-hidden rounded-full bg-neutral-200 dark:bg-neutral-700">
        <View
          className="h-full rounded-full bg-neutral-500 dark:bg-neutral-400"
          style={{
            width: `${barPercent(money.rupees, largestRupees)}%`,
            minWidth: money.rupees > 0 ? 2 : 0,
          }}
        />
      </View>
    </>
  );
};

const ComparedCandidate = ({
  row,
  largestRupees,
  stacked,
  locale,
}: {
  readonly row: ResultRow;
  readonly largestRupees: number;
  readonly stacked: boolean;
  readonly locale: Locale;
}) => {
  const L = labels[locale];
  const name = displayName(row.name, locale);
  const party = partyShort(row.party, locale);
  return (
    <View className="border-t border-neutral-200 px-4 pt-1 pb-4 dark:border-neutral-800">
      <Link asChild href={`/candidate/${row.candidateId}`}>
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={`${name}, ${party}`}
          accessibilityHint={L.openProfile}
          className="min-h-11 justify-center active:opacity-70"
        >
          <Text className="text-base font-medium text-neutral-900 dark:text-neutral-100">
            {name}{" "}
            <Text className="text-sm font-normal text-neutral-600 dark:text-neutral-400">
              {party}
            </Text>
          </Text>
        </Pressable>
      </Link>
      <View className={stacked ? "gap-2" : "flex-row gap-4"}>
        {(["assets", "liabilities"] as const).map((kind) => (
          <View key={kind} className={stacked ? "" : "flex-1"}>
            {stacked ? (
              <Text className="text-sm text-neutral-600 dark:text-neutral-400">{L[kind]}</Text>
            ) : null}
            <Figure
              declared={row.declared}
              label={L[kind]}
              largestRupees={largestRupees}
              locale={locale}
              money={row.declared?.[kind] ?? null}
            />
          </View>
        ))}
      </View>
    </View>
  );
};

export const AssetComparisonTable = ({
  comparison,
  locale,
  headingRef,
}: {
  readonly comparison: AssetComparison;
  readonly locale: Locale;
  readonly headingRef: Ref<ComponentRef<typeof Text>>;
}) => {
  const L = labels[locale];
  const { width, fontScale } = useWindowDimensions();
  const { candidates, largestRupees, hasUnreviewed } = comparison;
  const stacked = !figuresFitSideBySide({
    windowWidth: width,
    fontScale,
    longestAmount: rupeesText(largestRupees, locale),
  });
  return (
    <View className="pt-6">
      <Text
        ref={headingRef}
        accessibilityRole="header"
        className="text-lg font-semibold text-neutral-900 dark:text-neutral-100"
      >
        {L.compareTitle}
      </Text>
      <Text className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
        {L.compareIntro(formatNumber(candidates.length, locale))}
      </Text>
      <View className="mt-3 overflow-hidden rounded-xl border border-neutral-200 bg-neutral-50 dark:border-neutral-800 dark:bg-neutral-900">
        {stacked ? null : (
          <View className="flex-row gap-4 px-4 py-2">
            {[L.assets, L.liabilities].map((heading) => (
              <Text
                key={heading}
                className="flex-1 text-sm font-medium text-neutral-600 dark:text-neutral-400"
              >
                {heading}
              </Text>
            ))}
          </View>
        )}
        {candidates.map((row) => (
          <ComparedCandidate
            key={row.candidateId}
            largestRupees={largestRupees}
            locale={locale}
            row={row}
            stacked={stacked}
          />
        ))}
      </View>
      {hasUnreviewed ? (
        <Text className="mt-2 text-xs text-neutral-600 dark:text-neutral-400">
          {L.affidavitUnreviewed}
        </Text>
      ) : null}
    </View>
  );
};
