import { labels } from "@team-republic/client";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useLocale } from "../lib/locale.tsx";

const navLink =
  "rounded-md px-2 py-1 text-sm text-neutral-700 hover:bg-neutral-100 hover:text-neutral-900";
const navLinkActive = "rounded-md bg-neutral-100 px-2 py-1 text-sm font-medium text-neutral-900";

export type ShellWidth = "reading" | "wide" | "full";

const WIDTHS: Record<ShellWidth, string> = {
  reading: "mx-auto max-w-3xl px-4",
  wide: "mx-auto max-w-6xl px-4",
  full: "px-4",
};

export function AppShell({
  children,
  width: shellWidth = "reading",
}: {
  children: ReactNode;
  width?: ShellWidth;
}) {
  const { locale, toggleLocale } = useLocale();
  const L = labels[locale];
  const fullWidth = shellWidth === "full";
  const width = WIDTHS[shellWidth];

  return (
    <div className={fullWidth ? "flex h-dvh flex-col" : "flex min-h-dvh flex-col"}>
      <header className="sticky top-0 z-20 border-b border-neutral-200 bg-white/95 backdrop-blur">
        <div className={`${width} flex flex-wrap items-center sm:h-14 sm:gap-x-3`}>
          <Link
            to="/"
            className="flex h-14 items-center text-lg font-semibold text-neutral-900 hover:text-neutral-700"
          >
            {L.appName}
          </Link>
          <nav className="order-last -mx-2 flex h-10 w-full items-start gap-1 sm:order-none sm:mx-0 sm:h-auto sm:w-auto sm:items-center sm:gap-0">
            <Link
              to="/"
              activeOptions={{ exact: true, includeSearch: false }}
              className={navLink}
              activeProps={{ className: navLinkActive }}
            >
              {L.constituencies}
            </Link>
            <Link to="/map" className={navLink} activeProps={{ className: navLinkActive }}>
              {L.map}
            </Link>
            <Link
              to="/candidates"
              activeOptions={{ includeSearch: false }}
              className={`max-md:hidden ${navLink}`}
              activeProps={{ className: `max-md:hidden ${navLinkActive}` }}
            >
              {L.candidates}
            </Link>
            <Link to="/mps" className={navLink} activeProps={{ className: navLinkActive }}>
              {L.mps}
            </Link>
            <Link
              to="/leaderboard"
              activeOptions={{ includeSearch: false }}
              className={`max-md:hidden ${navLink}`}
              activeProps={{ className: `max-md:hidden ${navLinkActive}` }}
            >
              {L.leaderboardMenu}
            </Link>
          </nav>
          <Link
            to="/leaderboard"
            activeOptions={{ includeSearch: false }}
            aria-label={L.leaderboard}
            title={L.leaderboard}
            className="ml-auto inline-grid size-10 shrink-0 place-items-center rounded-md text-neutral-700 hover:bg-neutral-100 hover:text-neutral-900 md:hidden"
          >
            <svg width="18" height="18" viewBox="0 0 16 16" fill="none" aria-hidden>
              <path
                d="M2.5 13.5v-4M8 13.5v-11M13.5 13.5v-7"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </Link>
          <Link
            to="/candidates"
            activeOptions={{ includeSearch: false }}
            aria-label={L.searchCandidates}
            title={L.searchCandidates}
            className="inline-grid size-10 shrink-0 place-items-center rounded-md text-neutral-700 hover:bg-neutral-100 hover:text-neutral-900 md:hidden"
          >
            <svg width="18" height="18" viewBox="0 0 16 16" fill="none" aria-hidden>
              <circle cx="7" cy="7" r="5" stroke="currentColor" strokeWidth="1.6" />
              <path
                d="M11 11l3.5 3.5"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </svg>
          </Link>
          <button
            type="button"
            onClick={toggleLocale}
            className="shrink-0 md:ml-auto rounded-md border border-neutral-300 bg-white px-3 py-1.5 text-sm font-medium text-neutral-800 hover:bg-neutral-50"
            lang={locale === "en" ? "ta" : "en"}
          >
            {L.language}
          </button>
        </div>
      </header>
      {fullWidth ? (
        <main className="min-h-0 flex-1 overflow-y-auto lg:overflow-hidden">{children}</main>
      ) : (
        <>
          <main className={`${width} w-full flex-1 py-6`}>{children}</main>
          <footer className="border-t border-neutral-200">
            <div className={`${width} py-4 text-xs text-neutral-600`}>
              <Link
                to="/photos"
                className="underline decoration-neutral-400 underline-offset-2 hover:text-neutral-900"
              >
                {L.photosTitle} · {L.photoCredits}
              </Link>
            </div>
          </footer>
        </>
      )}
    </div>
  );
}
