import { useAtomValue } from "@effect/atom-react";
import { constituencyResultAtom, labels } from "@team-republic/client";
import type { ConstituencyId } from "@team-republic/contracts";
import { createFileRoute, Link } from "@tanstack/react-router";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useMemo } from "react";
import { CandidateComparison } from "../../components/candidate-comparison.tsx";
import { CandidatePicker } from "../../components/candidate-picker.tsx";
import { AsyncResultView } from "../../lib/async-result-view.tsx";
import { comparedCandidates, comparedInAddress } from "../../lib/compare.ts";
import { useLocale } from "../../lib/locale.tsx";
import { displayName } from "../../lib/names.ts";
import { useElectionTitle, usePageTitle } from "../../lib/page-title.ts";
import { seatPage } from "../../lib/seat-page.ts";
import { useRetry } from "../../lib/use-retry.ts";

export interface CompareSearch {
  readonly c?: string | undefined;
}

export const Route = createFileRoute("/constituencies/$constituencyId_/compare")({
  validateSearch: (search: Record<string, unknown>): CompareSearch =>
    search.c === undefined ? {} : { c: String(search.c) },
  loader: ({ context, params }) =>
    context.startLoading(constituencyResultAtom(params.constituencyId as ConstituencyId)),
  component: ComparePage,
});

const backLink = "text-sm text-neutral-600 underline hover:text-neutral-900";

function ComparePage() {
  const { constituencyId } = Route.useParams();
  const { c } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { locale } = useLocale();
  const L = labels[locale];
  const resultAtom = useMemo(
    () => constituencyResultAtom(constituencyId as ConstituencyId),
    [constituencyId],
  );
  const result = useAtomValue(resultAtom);
  const retry = useRetry(resultAtom);
  const seat = AsyncResult.isSuccess(result) ? result.value : null;
  const electionTitle = useElectionTitle();
  usePageTitle(
    L.compareCandidates,
    seat === null ? null : displayName(seat.constituency.name, locale),
    seat === null ? null : electionTitle(seat.election),
  );

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">
        {L.compareCandidates}
      </h1>
      <AsyncResultView
        result={result}
        retry={retry}
        locale={locale}
        notFound={L.comparisonGone}
        onSuccess={({ candidates, constituency, election }) => {
          const { chosen, missing } = comparedCandidates(candidates, c);
          return (
            <>
              <p className="mt-1 text-sm text-neutral-700">
                <Link
                  to={seatPage(election.house)}
                  params={{ constituencyId: constituency.id }}
                  className="font-medium text-neutral-900 underline decoration-neutral-300 underline-offset-2 hover:decoration-neutral-800"
                >
                  {displayName(constituency.name, locale)}
                </Link>
                {" · "}
                {electionTitle(election)}
              </p>
              <p className="mt-1 text-xs text-neutral-600">{L.compareOrder}</p>
              <CandidatePicker
                candidates={candidates}
                chosen={chosen}
                missing={missing}
                onChoose={(ids) =>
                  void navigate({
                    search: { c: comparedInAddress(ids) },
                    replace: true,
                    resetScroll: false,
                  })
                }
                locale={locale}
              />
              <CandidateComparison
                constituencyId={constituency.id}
                chosen={chosen}
                locale={locale}
              />
            </>
          );
        }}
      />
      <p className="mt-8">
        {seat === null ? (
          <Link to="/" className={backLink}>
            ← {L.constituencies}
          </Link>
        ) : (
          <Link
            to={seatPage(seat.election.house)}
            params={{ constituencyId: seat.constituency.id }}
            className={backLink}
          >
            ← {displayName(seat.constituency.name, locale)}
          </Link>
        )}
      </p>
    </div>
  );
}
