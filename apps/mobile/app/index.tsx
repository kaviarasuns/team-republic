import { LegendList } from "@legendapp/list/react-native";
import { constituenciesAtom, labels } from "@team-republic/client";
import type { ElectionId } from "@team-republic/contracts";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { Link, router, useLocalSearchParams } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AsyncResultView, useAsyncResult } from "../src/async-result";
import { displayName, reservationLabel } from "../src/display-name";
import { useLocale } from "../src/locale-context";
import { matchesQuery } from "../src/matches-query";
import { YearPicker } from "../src/year-picker";

export default function ConstituenciesScreen() {
  const { locale } = useLocale();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ election?: string }>();
  const election =
    typeof params.election === "string" && params.election !== ""
      ? (params.election as ElectionId)
      : undefined;
  const listAtom = useMemo(() => constituenciesAtom(election), [election]);
  const { result, retry } = useAsyncResult(listAtom);
  const [query, setQuery] = useState("");
  const shown = AsyncResult.isSuccess(result) ? result.value.election.id : (election ?? null);

  return (
    <View className="flex-1 bg-white dark:bg-neutral-950">
      <View className="px-4 pt-3">
        <YearPicker
          selected={shown}
          onSelect={(next) => router.setParams({ election: next })}
          locale={locale}
        />
        <Link
          asChild
          href={{ pathname: "/map", params: shown === null ? {} : { election: shown } }}
        >
          <Pressable
            accessibilityRole="link"
            className="mb-3 min-h-11 flex-row items-center justify-between rounded-xl border border-neutral-300 px-4 active:bg-neutral-100 dark:border-neutral-700 dark:active:bg-neutral-800"
          >
            <Text className="text-base font-medium text-neutral-900 dark:text-neutral-100">
              {labels[locale].map}
            </Text>
            <Text className="text-base text-neutral-500 dark:text-neutral-400">→</Text>
          </Pressable>
        </Link>
      </View>
      <AsyncResultView locale={locale} result={result} retry={retry}>
        {(data) => {
          const filtered = data.constituencies.filter((item) => matchesQuery(item, query, locale));
          const electionTitle = displayName(data.election.name, locale);

          return (
            <View className="flex-1 px-4 pb-4" style={{ paddingBottom: insets.bottom + 16 }}>
              <Text className="pb-2 text-sm text-neutral-600 dark:text-neutral-400">
                {electionTitle} · {data.election.year}
              </Text>
              <TextInput
                accessibilityLabel={labels[locale].constituencies}
                className="mb-3 min-h-12 rounded-xl border border-neutral-300 bg-neutral-50 px-4 text-base text-neutral-900 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100"
                onChangeText={setQuery}
                placeholder={labels[locale].search}
                placeholderTextColorClassName="accent-neutral-500 dark:accent-neutral-400"
                value={query}
              />
              {filtered.length === 0 ? (
                <View className="flex-1 items-center justify-center p-6">
                  <Text className="text-center text-base text-neutral-700 dark:text-neutral-300">
                    {labels[locale].noSearchResults}
                  </Text>
                </View>
              ) : (
                <LegendList
                  data={filtered}
                  estimatedItemSize={72}
                  extraData={locale}
                  keyboardShouldPersistTaps="handled"
                  keyExtractor={(item) => item.id}
                  renderItem={({ item }) => {
                    const reservation = reservationLabel(item.reservation, locale);
                    return (
                      <Link asChild href={`/constituency/${item.id}`}>
                        <Pressable className="mb-2 min-h-[72px] rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3 active:bg-neutral-100 dark:border-neutral-800 dark:bg-neutral-900 dark:active:bg-neutral-800">
                          <Text className="text-xs text-neutral-500 dark:text-neutral-400">
                            {item.number}
                            {reservation ? ` · ${reservation}` : ""}
                          </Text>
                          <Text className="text-lg font-medium text-neutral-900 dark:text-neutral-100">
                            {displayName(item.name, locale)}
                          </Text>
                        </Pressable>
                      </Link>
                    );
                  }}
                />
              )}
            </View>
          );
        }}
      </AsyncResultView>
    </View>
  );
}
