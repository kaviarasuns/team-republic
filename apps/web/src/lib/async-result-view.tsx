import { errorKind, errorLabel, labels, type Locale } from "@team-republic/client";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import type { ReactNode } from "react";

const notice = "rounded-lg border border-neutral-200 bg-white px-4 py-6 text-neutral-700";
const failure = "rounded-lg border border-red-200 bg-red-50 px-4 py-6 text-red-900";

export function AsyncResultView<A, E>({
  result,
  locale,
  onSuccess,
}: {
  result: AsyncResult.AsyncResult<A, E>;
  locale: Locale;
  onSuccess: (value: A) => ReactNode;
}) {
  return AsyncResult.matchWithWaiting(result, {
    onWaiting: () => (
      <p className="py-8 text-center text-neutral-600" role="status">
        {labels[locale].loading}
      </p>
    ),
    onSuccess: (success) => onSuccess(success.value),
    onError: (error) =>
      errorKind(error) === "failed" ? (
        <p className={failure} role="alert">
          {labels[locale].loadFailed}
        </p>
      ) : (
        <p className={notice} role="status">
          {errorLabel(error, locale)}
        </p>
      ),
    onDefect: () => (
      <p className={failure} role="alert">
        {labels[locale].loadFailed}
      </p>
    ),
  });
}
