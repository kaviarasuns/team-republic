import { useAtomValue } from "@effect/atom-react";
import {
  electionMapAtom,
  electionsAtom,
  formatNumber,
  labels,
  latestAssemblyElections,
  latestSeatResultsAtom,
  type Locale,
  mpsAtom,
  partyShort,
  type SeatResult,
} from "@team-republic/client";
import { Link } from "@tanstack/react-router";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import type { ReactNode } from "react";
import { AsyncResultView } from "../lib/async-result-view.tsx";
import { assemblyBoundariesAtom } from "../lib/boundaries.ts";
import { displayName } from "../lib/names.ts";
import { useRetry } from "../lib/use-retry.ts";
import { GuideLink } from "./guide-link.tsx";
import { mpName } from "./mp.tsx";
import { VacantTag } from "./vacant-tag.tsx";

const textLink = "underline decoration-neutral-300 underline-offset-2 hover:decoration-neutral-800";

export function LatestResults({
  locale,
  children,
}: {
  locale: Locale;
  children: (seats: ReadonlyMap<number, SeatResult>) => ReactNode;
}) {
  const elections = useAtomValue(electionsAtom);
  const maps = AsyncResult.isSuccess(elections)
    ? latestAssemblyElections(elections.value.elections).map(({ id }) => electionMapAtom(id))
    : [];
  return (
    <AsyncResultView
      result={useAtomValue(latestSeatResultsAtom)}
      retry={useRetry(electionsAtom, ...maps)}
      locale={locale}
      onSuccess={children}
    />
  );
}

export function SeatFacts({
  seat: { election, outcome },
  locale,
}: {
  seat: SeatResult;
  locale: Locale;
}) {
  const L = labels[locale];
  const { constituency, winner, margin, isVacant } = outcome;
  const name = winner === null ? null : displayName(winner.name, locale);
  const party = winner === null ? null : partyShort(winner.party, locale);
  const lastResult = [
    election.kind === "bye" ? `${L.byeElection} ${election.year}` : election.year,
    isVacant ? name : null,
    isVacant ? party : null,
    margin === null ? null : L.wonBy(formatNumber(margin, locale)),
  ].filter((part) => part !== null);
  return (
    <div>
      <h3 className="flex items-baseline gap-2 text-xl font-semibold tracking-tight">
        <span className="text-sm text-neutral-500 tabular-nums">
          {formatNumber(constituency.number, locale)}
        </span>
        <Link
          to="/constituencies/$constituencyId"
          params={{ constituencyId: constituency.id }}
          className={`-my-2 min-w-0 py-2 break-words ${textLink}`}
        >
          {displayName(constituency.name, locale)}
        </Link>
      </h3>
      <dl className="mt-2 grid gap-x-6 gap-y-1.5 text-sm sm:grid-cols-3">
        <Fact label={L.mla}>
          {isVacant ? (
            <>
              <VacantTag locale={locale} />{" "}
              <GuideLink topic="bye-election" subject={L.vacantTag} locale={locale} />
            </>
          ) : null}
          {isVacant || winner === null ? null : <Person name={name} party={party} />}
          {winner === null ? L.noResult : null}
        </Fact>
        <Fact label={L.mp}>
          <MpOf seat={constituency.number} locale={locale} />
        </Fact>
        <Fact label={L.lastResult}>{lastResult.join(" · ")}</Fact>
      </dl>
    </div>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[5.5rem_minmax(0,1fr)] items-baseline gap-x-3 sm:block">
      <dt className="text-xs text-neutral-600">{label}</dt>
      <dd className="min-w-0 break-words text-neutral-900">{children}</dd>
    </div>
  );
}

function Person({ name, party }: { name: string | null; party: string | null }) {
  return (
    <>
      <span className="font-semibold">{name}</span> · {party}
    </>
  );
}

function MpOf({ seat, locale }: { seat: number; locale: Locale }) {
  const L = labels[locale];
  const result = AsyncResult.all([useAtomValue(assemblyBoundariesAtom), useAtomValue(mpsAtom)]);
  const retry = useRetry(assemblyBoundariesAtom, mpsAtom);
  if (AsyncResult.isFailure(result)) {
    return (
      <button type="button" onClick={retry} className={`cursor-pointer ${textLink}`}>
        {L.tryAgain}
      </button>
    );
  }
  if (!AsyncResult.isSuccess(result)) return L.loading;
  const [{ features }, { seats }] = result.value;
  const number = features.find(({ properties }) => properties.seat === seat)?.properties
    .lokSabhaSeat;
  const found = seats.find(({ constituency }) => constituency.number === number);
  if (found === undefined) return L.notFound;
  const { constituency, mp } = found;
  return (
    <>
      {mp.status === "sitting" ? (
        <Person name={mpName(mp, locale)} party={mp.party ?? L.independent} />
      ) : (
        mpName(mp, locale)
      )}
      {" · "}
      <Link
        to="/mps/$constituencyId"
        params={{ constituencyId: constituency.id }}
        className={textLink}
      >
        {displayName(constituency.name, locale)}
      </Link>
    </>
  );
}
