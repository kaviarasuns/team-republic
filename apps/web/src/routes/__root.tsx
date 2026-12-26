import { createRootRouteWithContext, Outlet, useRouterState } from "@tanstack/react-router";
import type { Atom } from "effect/reactivity/Atom";
import { useEffect, useRef } from "react";
import { AppShell, type ShellWidth } from "../components/app-shell.tsx";

interface RouterContext {
  readonly startLoading: (...atoms: ReadonlyArray<Atom<unknown>>) => void;
}

export const Route = createRootRouteWithContext<RouterContext>()({
  component: RootComponent,
});

const WIDE = [/^\/$/, /^\/(leaderboard|records)$/, /^\/(elections|districts)(\/|$)/, /\/compare$/];

const widthOf = (pathname: string): ShellWidth => {
  if (pathname === "/map") return "full";
  return WIDE.some((pattern) => pattern.test(pathname)) ? "wide" : "reading";
};

function RootComponent() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const openedPath = useRouterState({ select: (state) => state.resolvedLocation?.pathname });
  const focusedPath = useRef(pathname);
  useEffect(() => {
    if (openedPath === undefined || focusedPath.current === openedPath) return;
    focusedPath.current = openedPath;
    document.getElementById("main")?.focus({ preventScroll: true });
  }, [openedPath]);
  return (
    <AppShell width={widthOf(pathname)}>
      <Outlet />
    </AppShell>
  );
}
