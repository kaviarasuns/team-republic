import type { Locale } from "@team-republic/client";
import { labels } from "@team-republic/client";
import type { ReactNode } from "react";
import * as AsyncResult from "effect/reactivity/AsyncResult";

type AsyncResultViewProps<A, E> = {
  result: AsyncResult.AsyncResult<A, E>;
  retry: () => void;
  locale: Locale;
  onSuccess: (value: A) => ReactNode;
  notFound?: string;
};

export function LoadFailed({
  retry,
  locale,
  className = "",
}: {
  retry: () => void;
  locale: Locale;
  className?: string;
}) {
  const L = labels[locale];
  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-5 text-red-900 ${className}`}
      role="alert"
    >
      <p>{L.loadFailed}</p>
      <button
        type="button"
        onClick={retry}
        className="min-h-11 rounded-lg border border-red-300 bg-white px-4 text-sm font-medium text-red-900 hover:bg-red-100"
      >
        {L.tryAgain}
      </button>
    </div>
  );
}

function errorMessage(
  error: unknown,
  retry: () => void,
  locale: Locale,
  notFound: string | undefined,
): ReactNode {
  const L = labels[locale];
  if (
    typeof error === "object" &&
    error !== null &&
    "_tag" in error &&
    typeof (error as { _tag: unknown })._tag === "string"
  ) {
    const tag = (error as { _tag: string })._tag;
    switch (tag) {
      case "DataUnavailable":
        return (
          <p
            className="rounded-lg border border-neutral-200 bg-white px-4 py-6 text-neutral-700"
            role="status"
          >
            {L.dataUnavailable}
          </p>
        );
      case "ConstituencyNotFound":
      case "CandidateNotFound":
      case "ElectionNotFound":
      case "PartyNotFound":
      case "DistrictNotFound":
        return (
          <p
            className="rounded-lg border border-neutral-200 bg-white px-4 py-6 text-neutral-700"
            role="status"
          >
            {notFound ?? L.notFound}
          </p>
        );
      default:
        break;
    }
  }
  return <LoadFailed retry={retry} locale={locale} />;
}

export function AsyncResultView<A, E>({
  result,
  retry,
  locale,
  onSuccess,
  notFound,
}: AsyncResultViewProps<A, E>) {
  const L = labels[locale];

  return AsyncResult.matchWithWaiting(result, {
    onWaiting: (waiting) =>
      AsyncResult.isSuccess(waiting) ? (
        onSuccess(waiting.value)
      ) : (
        <p className="py-8 text-center text-neutral-600" role="status">
          {L.loading}
        </p>
      ),
    onSuccess: (success) => onSuccess(success.value),
    onError: (error) => errorMessage(error, retry, locale, notFound),
    onDefect: () => <LoadFailed retry={retry} locale={locale} />,
  });
}
