import { createRootRoute, Outlet, useRouterState } from "@tanstack/react-router";
import { AppShell, type ShellWidth } from "../components/app-shell.tsx";

export const Route = createRootRoute({
  component: RootComponent,
});

const WIDE = [/^\/$/, /^\/(leaderboard|records)$/, /^\/(elections|districts)(\/|$)/, /\/compare$/];

const widthOf = (pathname: string): ShellWidth => {
  if (pathname === "/map") return "full";
  return WIDE.some((pattern) => pattern.test(pathname)) ? "wide" : "reading";
};

function RootComponent() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  return (
    <AppShell width={widthOf(pathname)}>
      <Outlet />
    </AppShell>
  );
}
