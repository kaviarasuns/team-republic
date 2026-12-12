import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useState } from "react";

export function useLastSuccess<A, E>(result: AsyncResult.AsyncResult<A, E>): A | null {
  const [last, setLast] = useState<A | null>(null);
  const fresh = AsyncResult.isSuccess(result) ? result.value : null;
  if (fresh !== null && fresh !== last) setLast(fresh);
  return AsyncResult.isFailure(result) ? null : (fresh ?? last);
}
