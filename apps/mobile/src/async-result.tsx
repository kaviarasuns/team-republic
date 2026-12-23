import { useAtomRefresh, useAtomValue } from "@effect/atom-react";
import { electionsAtom, labels, type Locale } from "@team-republic/client";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import type { Atom } from "effect/reactivity/Atom";
import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";

const hasErrorTag = (error: unknown, tag: string): boolean =>
  typeof error === "object" &&
  error !== null &&
  "_tag" in error &&
  (error as { _tag: string })._tag === tag;

const messageForAnswer = (error: unknown, locale: Locale): string | null => {
  if (hasErrorTag(error, "DataUnavailable")) return labels[locale].dataUnavailable;
  if (
    hasErrorTag(error, "ConstituencyNotFound") ||
    hasErrorTag(error, "CandidateNotFound") ||
    hasErrorTag(error, "ElectionNotFound")
  ) {
    return labels[locale].notFound;
  }
  return null;
};

const Message = ({ text, children }: { readonly text: string; readonly children?: ReactNode }) => (
  <View className="flex-1 items-center justify-center p-6">
    <Text className="text-center text-base text-neutral-800 dark:text-neutral-200">{text}</Text>
    {children}
  </View>
);

export const useAsyncResult = <A, E>(atom: Atom<AsyncResult.AsyncResult<A, E>>) => {
  const result = useAtomValue(atom);
  const refresh = useAtomRefresh(atom);
  const refreshElections = useAtomRefresh(electionsAtom);
  const retry = () => {
    refresh();
    refreshElections();
  };
  return { result, retry };
};

export const AsyncResultView = <A, E>({
  result,
  retry,
  locale,
  children,
}: {
  readonly result: AsyncResult.AsyncResult<A, E>;
  readonly retry: () => void;
  readonly locale: Locale;
  readonly children: (value: A) => ReactNode;
}) => {
  const loadFailed = (
    <Message text={labels[locale].loadFailed}>
      <Pressable
        accessibilityRole="button"
        className="mt-4 min-h-11 justify-center rounded-full bg-neutral-900 px-5 active:opacity-70 dark:bg-neutral-100"
        onPress={retry}
      >
        <Text className="text-base font-medium text-white dark:text-neutral-900">
          {labels[locale].tryAgain}
        </Text>
      </Pressable>
    </Message>
  );
  return AsyncResult.matchWithWaiting(result, {
    onWaiting: (waiting) =>
      AsyncResult.isSuccess(waiting) ? (
        <>{children(waiting.value)}</>
      ) : (
        <View className="flex-1 items-center justify-center p-6">
          <ActivityIndicator accessibilityLabel={labels[locale].loading} />
          <Text className="mt-3 text-base text-neutral-600 dark:text-neutral-400">
            {labels[locale].loading}
          </Text>
        </View>
      ),
    onSuccess: ({ value }) => <>{children(value)}</>,
    onError: (error) => {
      const answer = messageForAnswer(error, locale);
      return answer === null ? loadFailed : <Message text={answer} />;
    },
    onDefect: () => loadFailed,
  });
};
