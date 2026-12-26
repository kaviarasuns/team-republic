import { RegistryContext } from "@effect/atom-react";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import type { Atom } from "effect/reactivity/Atom";
import { useContext, useEffect } from "react";

export const useRetry = (
  ...atoms: ReadonlyArray<Atom<AsyncResult.AsyncResult<unknown, unknown>>>
): (() => void) => {
  const registry = useContext(RegistryContext);
  const retry = () => {
    for (const atom of atoms) {
      const current = registry.get(atom);
      if (AsyncResult.isFailure(current) && !current.waiting) registry.refresh(atom);
    }
  };
  useEffect(retry, [registry, ...atoms]);
  return retry;
};
