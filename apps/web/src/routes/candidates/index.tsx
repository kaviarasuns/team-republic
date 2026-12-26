import { useAtomValue } from "@effect/atom-react";
import {
  candidateSearchAtom,
  formatNumber,
  labels,
  type Locale,
  partyShort,
} from "@team-republic/client";
import { CANDIDATE_QUERY_MAX, type FoundCandidate } from "@team-republic/contracts";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { AsyncResultView } from "../../lib/async-result-view.tsx";
import { useLocale } from "../../lib/locale.tsx";
import { displayName } from "../../lib/names.ts";
import { useElectionTitle, usePageTitle } from "../../lib/page-title.ts";
import { useRetry } from "../../lib/use-retry.ts";

const TYPING_PAUSE_MS = 300;

export interface CandidatesSearch {
  readonly q?: string | undefined;
}

export const Route = createFileRoute("/candidates/")({
  validateSearch: (search: Record<string, unknown>): CandidatesSearch => {
    const q = String(search.q ?? "")
      .trim()
      .slice(0, CANDIDATE_QUERY_MAX);
    return q === "" ? {} : { q };
  },
  component: CandidatesPage,
});

export const isSearchable = (query: string): boolean =>
  /[\p{L}\p{N}]\p{M}*[\p{L}\p{N}]/u.test(query);

function CandidatesPage() {
  const { locale } = useLocale();
  const L = labels[locale];
  const { q = "" } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const [typed, setTyped] = useState(q);
  const [searched, setSearched] = useState(q);
  if (q !== searched) {
    setSearched(q);
    if (typed.trim() !== q) setTyped(q);
  }
  usePageTitle(q === "" ? null : q, L.candidates);

  useEffect(() => {
    const next = typed.trim();
    if (next === q) return;
    const timer = window.setTimeout(
      () => void navigate({ search: next === "" ? {} : { q: next }, replace: true }),
      TYPING_PAUSE_MS,
    );
    return () => window.clearTimeout(timer);
  }, [navigate, q, typed]);

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">{L.candidates}</h1>
      <input
        type="search"
        value={typed}
        onChange={(event) => setTyped(event.target.value)}
        maxLength={CANDIDATE_QUERY_MAX}
        placeholder={L.candidateNameHint}
        aria-label={L.searchCandidates}
        aria-describedby="candidate-search-help"
        autoComplete="off"
        spellCheck={false}
        className="mt-4 h-11 w-full rounded-xl bg-white px-3.5 text-base shadow-card outline-none placeholder:text-neutral-500 focus-visible:shadow-[0_0_0_1px_rgb(0_0_0/0.5),0_0_0_4px_rgb(0_0_0/0.06)] sm:h-10 sm:text-sm"
      />
      <p id="candidate-search-help" className="mt-2 text-sm text-neutral-600">
        {L.candidateSearchHelp}
      </p>
      {isSearchable(q) ? <Found query={q} locale={locale} /> : null}
    </div>
  );
}

function Found({ query, locale }: { query: string; locale: Locale }) {
  const L = labels[locale];
  const atom = useMemo(() => candidateSearchAtom(query), [query]);
  return (
    <AsyncResultView
      result={useAtomValue(atom)}
      retry={useRetry(atom)}
      locale={locale}
      onSuccess={({ total, candidates }) =>
        total === 0 ? (
          <p className="py-8 text-center text-neutral-600" role="status">
            {L.noCandidateMatches}
          </p>
        ) : (
          <>
            <p className="mt-5 text-sm font-semibold text-neutral-700" role="status">
              {total > candidates.length
                ? L.firstCandidates(
                    formatNumber(candidates.length, locale),
                    formatNumber(total, locale),
                  )
                : L.candidatesFound(formatNumber(total, locale), total)}
            </p>
            <p className="mt-1 text-xs text-neutral-600">{L.oneRowPerElection}</p>
            <ul className="mt-2 overflow-hidden rounded-xl bg-white shadow-card">
              {candidates.map((candidate) => (
                <li
                  key={candidate.candidateId}
                  className="[&+&]:shadow-[0_-1px_0_rgba(0,0,0,0.07)]"
                >
                  <CandidateRow candidate={candidate} locale={locale} />
                </li>
              ))}
            </ul>
          </>
        )
      }
    />
  );
}

function CandidateRow({ candidate, locale }: { candidate: FoundCandidate; locale: Locale }) {
  const electionTitle = useElectionTitle();
  return (
    <Link
      to="/candidates/$candidateId"
      params={{ candidateId: candidate.candidateId }}
      className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-3 px-3.5 py-2.5 text-sm hover:bg-neutral-50"
    >
      <span className="min-w-0">
        <span className="font-medium break-words text-neutral-900">
          {displayName(candidate.name, locale)}
        </span>
        {candidate.isWinner ? (
          <span className="ml-2 inline-block rounded px-1.5 py-px text-[11px] font-semibold text-neutral-900 shadow-[inset_0_0_0_1px_rgba(0,0,0,0.3)]">
            {labels[locale].winner}
          </span>
        ) : null}
        <span className="block break-words text-neutral-700">
          {displayName(candidate.constituency.name, locale)}
        </span>
        <span className="block text-xs text-neutral-600">{electionTitle(candidate.election)}</span>
      </span>
      <span className="font-medium text-neutral-800">{partyShort(candidate.party, locale)}</span>
    </Link>
  );
}
