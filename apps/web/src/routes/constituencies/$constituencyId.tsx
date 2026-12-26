import { useAtomValue } from "@effect/atom-react";
import {
  assemblySeatHistoryAtom,
  assemblySeatMpAtom,
  constituencyResultAtom,
  labels,
} from "@team-republic/client";
import type { ConstituencyId } from "@team-republic/contracts";
import { createFileRoute, Link } from "@tanstack/react-router";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useMemo } from "react";
import {
  ConstituencyHeading,
  ConstituencyResultBody,
} from "../../components/constituency-result.tsx";
import { YourMp } from "../../components/mp.tsx";
import { SaveMySeat } from "../../components/save-my-seat.tsx";
import { SeatHistory } from "../../components/seat-history.tsx";
import { AsyncResultView } from "../../lib/async-result-view.tsx";
import { useLocale } from "../../lib/locale.tsx";
import { displayName } from "../../lib/names.ts";
import { useElectionTitle, usePageTitle } from "../../lib/page-title.ts";
import { useRetry } from "../../lib/use-retry.ts";

export const Route = createFileRoute("/constituencies/$constituencyId")({
  loader: ({ context, params }) => {
    const id = params.constituencyId as ConstituencyId;
    context.startLoading(
      constituencyResultAtom(id),
      assemblySeatMpAtom(id),
      assemblySeatHistoryAtom(id),
    );
  },
  component: ConstituencyResultPage,
});

function ConstituencyResultPage() {
  const { constituencyId } = Route.useParams();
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
    seat === null ? null : displayName(seat.constituency.name, locale),
    seat === null ? null : electionTitle(seat.election),
  );
  const backSearch = seat === null ? {} : { election: seat.election.id };

  return (
    <div>
      {seat === null ? <h1 className="sr-only">{L.constituency}</h1> : null}
      <AsyncResultView
        result={result}
        retry={retry}
        locale={locale}
        onSuccess={(data) => (
          <>
            <ConstituencyHeading
              election={data.election}
              constituency={data.constituency}
              locale={locale}
            />
            <SaveMySeat election={data.election} seat={data.constituency.number} locale={locale} />
            <YourMp constituencyId={data.constituency.id} locale={locale} />
            <ConstituencyResultBody data={data} locale={locale} />
            <SeatHistory constituencyId={data.constituency.id} locale={locale} />
          </>
        )}
      />
      <p className="mt-6">
        <Link
          to="/"
          search={backSearch}
          className="text-sm text-neutral-600 underline hover:text-neutral-900"
        >
          ← {L.constituencies}
        </Link>
      </p>
    </div>
  );
}
