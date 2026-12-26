import { labels } from "@team-republic/client";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useLocale } from "../lib/locale.tsx";

const navLink =
  "inline-flex min-h-11 items-center rounded-md px-1.5 py-1 text-sm text-neutral-700 sm:min-h-0 sm:px-2 hover:bg-neutral-100 hover:text-neutral-900";
const navLinkActive =
  "inline-flex min-h-11 items-center rounded-md bg-neutral-100 px-1.5 py-1 text-sm font-medium sm:px-2 text-neutral-900 sm:min-h-0";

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
      <a
        href="#main"
        className="absolute z-30 rounded-br-lg bg-neutral-900 px-4 py-3 text-white not-focus:sr-only"
      >
        {L.skipToContent}
      </a>
      <header className="tall:sticky top-0 z-20 border-b border-neutral-200 bg-white/95 backdrop-blur">
        <div className={`${width} flex flex-wrap items-center sm:min-h-14 sm:gap-x-3`}>
          <Link
            to="/"
            className="flex min-h-14 items-center text-lg font-semibold text-neutral-900 hover:text-neutral-700"
          >
            {L.appName}
          </Link>
          <nav className="order-last -mx-1.5 flex min-h-11 w-full flex-wrap items-center sm:order-none sm:mx-0 sm:min-h-0 sm:w-auto sm:items-center sm:gap-0">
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
            className="ml-auto inline-grid size-11 shrink-0 place-items-center rounded-md text-neutral-700 hover:bg-neutral-100 hover:text-neutral-900 md:hidden"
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
            className="inline-grid size-11 shrink-0 place-items-center rounded-md text-neutral-700 hover:bg-neutral-100 hover:text-neutral-900 md:hidden"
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
            className="min-h-11 shrink-0 rounded-md border border-neutral-300 bg-white px-2.5 sm:min-h-0 sm:px-3 sm:py-1.5 md:ml-auto text-sm font-medium text-neutral-800 hover:bg-neutral-50"
            lang={locale === "en" ? "ta" : "en"}
          >
            {L.language}
          </button>
        </div>
      </header>
      {fullWidth ? (
        <main
          id="main"
          tabIndex={-1}
          className="min-h-0 flex-1 overflow-y-auto outline-none lg:overflow-hidden"
        >
          {children}
        </main>
      ) : (
        <>
          <main
            id="main"
            tabIndex={-1}
            className={`${width} min-h-dvh w-full flex-1 py-6 outline-none`}
          >
            {children}
          </main>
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
