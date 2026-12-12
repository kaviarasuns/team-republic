import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useState } from "react";

export function useLastSuccess<A, E>(
  result: AsyncResult.AsyncResult<A, E>,
): { readonly data: A | null; readonly stale: boolean } {
  const [last, setLast] = useState<A | null>(null);
  const fresh = AsyncResult.isSuccess(result) ? result.value : null;
  if (fresh !== null && fresh !== last) setLast(fresh);
  if (AsyncResult.isFailure(result)) return { data: null, stale: false };
  return fresh !== null ? { data: fresh, stale: false } : { data: last, stale: last !== null };
}
