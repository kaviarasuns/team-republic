import { useAtomValue } from "@effect/atom-react";
import {
  formatNumber,
  labels,
  type Locale,
  lokSabhaSeatAtom,
  partyShort,
} from "@team-republic/client";
import type {
  AssemblySegment,
  ConstituencyId,
  LokSabhaSeat,
  SeatWinner,
  SegmentCandidate,
  UnpublishedByeElection,
} from "@team-republic/contracts";
import { createFileRoute, Link } from "@tanstack/react-router";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useMemo } from "react";
import {
  ConstituencyHeading,
  ConstituencyResultBody,
  noticeBox,
} from "../../components/constituency-result.tsx";
import { CheckedNote, MpCard } from "../../components/mp.tsx";
import { AsyncResultView } from "../../lib/async-result-view.tsx";
import { useLocale } from "../../lib/locale.tsx";
import { displayName } from "../../lib/names.ts";
import { useElectionTitle, usePageTitle } from "../../lib/page-title.ts";
import { SourceLink } from "../../lib/source-link.tsx";
import { useRetry } from "../../lib/use-retry.ts";

export const Route = createFileRoute("/mps/$constituencyId")({
  loader: ({ context, params }) =>
    context.startLoading(lokSabhaSeatAtom(params.constituencyId as ConstituencyId)),
  component: LokSabhaSeatPage,
});

const textLink = "underline decoration-neutral-300 underline-offset-2 hover:decoration-neutral-800";

function LokSabhaSeatPage() {
  const { constituencyId } = Route.useParams();
  const { locale } = useLocale();
  const L = labels[locale];
  const seatAtom = useMemo(
    () => lokSabhaSeatAtom(constituencyId as ConstituencyId),
    [constituencyId],
  );
  const result = useAtomValue(seatAtom);
  const retry = useRetry(seatAtom);
  const shown = AsyncResult.isSuccess(result) ? result.value.result : null;
  const electionTitle = useElectionTitle();
  usePageTitle(
    shown === null ? null : displayName(shown.constituency.name, locale),
    shown === null ? null : electionTitle(shown.election),
  );
  return (
    <div>
      {shown === null ? <h1 className="sr-only">{L.lokSabhaConstituency}</h1> : null}
      <AsyncResultView
        result={result}
        retry={retry}
        locale={locale}
        onSuccess={(data) => (
          <>
            <ConstituencyHeading
              election={data.result.election}
              constituency={data.result.constituency}
              locale={locale}
            />
            {data.mp === null ? (
              <PastResultNote seat={data} locale={locale} />
            ) : (
              <MpCard mp={data.mp} candidates={data.result.candidates} locale={locale} />
            )}
            <CheckedNote check={data.check} locale={locale} />
            {data.unpublishedByeElection === null ? null : (
              <UnpublishedByeElectionNotice
                byeElection={data.unpublishedByeElection}
                locale={locale}
              />
            )}
            <Segments segments={data.segments} locale={locale} />
            <ConstituencyResultBody data={data.result} member={data} locale={locale} />
            <OtherElections elections={data.otherElections} locale={locale} />
            <p className="mt-6">
              <Link
                to="/mps"
                search={data.mp === null ? { election: data.generalElectionId } : {}}
                className="text-sm text-neutral-600 underline hover:text-neutral-900"
              >
                ← {L.mps}
                {data.mp === null && data.result.election.kind === "general"
                  ? ` (${data.result.election.year})`
                  : ""}
              </Link>
            </p>
          </>
        )}
      />
      {AsyncResult.isFailure(result) ? (
        <p className="mt-6">
          <Link to="/mps" className="text-sm text-neutral-600 underline hover:text-neutral-900">
            ← {L.mps}
          </Link>
        </p>
      ) : null}
    </div>
  );
}

function PastResultNote({ seat, locale }: { seat: LokSabhaSeat; locale: Locale }) {
  const L = labels[locale];
  const { year } = seat.result.election;
  return (
    <p className="mt-4 text-sm text-neutral-700">
      {L.pastResultNote(year)}{" "}
      {seat.todaysSeatId === null ? null : (
        <Link
          to="/mps/$constituencyId"
          params={{ constituencyId: seat.todaysSeatId }}
          className={textLink}
        >
          {L.seeCurrentMp}
        </Link>
      )}
    </p>
  );
}

function UnpublishedByeElectionNotice({
  byeElection,
  locale,
}: {
  byeElection: UnpublishedByeElection;
  locale: Locale;
}) {
  const L = labels[locale];
  return (
    <section aria-label={L.byeElection} className={`mt-4 ${noticeBox}`}>
      <p>{L.unpublishedByeElection(byeElection.member)}</p>
      <p className="mt-1 text-xs">
        <a
          href={byeElection.sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={textLink}
        >
          {L.parliamentMemberList}
        </a>
      </p>
    </section>
  );
}

function OtherElections({
  elections,
  locale,
}: {
  elections: ReadonlyArray<SeatWinner>;
  locale: Locale;
}) {
  const L = labels[locale];
  if (elections.length === 0) return null;
  return (
    <section className="mt-8">
      <h2 className="text-sm font-semibold text-neutral-700">{L.otherLokSabhaElections}</h2>
      <ul className="mt-2 overflow-hidden rounded-xl bg-white shadow-card">
        {elections.map(({ election, constituencyId, winner }) => (
          <li key={election.id} className="[&+&]:shadow-[0_-1px_0_rgba(0,0,0,0.07)]">
            <Link
              to="/mps/$constituencyId"
              params={{ constituencyId }}
              className="grid grid-cols-[2.5rem_minmax(0,1fr)_auto] items-baseline gap-3 px-3.5 py-2.5 text-sm hover:bg-neutral-50"
            >
              <span className="text-neutral-600 tabular-nums">{election.year}</span>
              <span className="min-w-0 break-words text-neutral-900">
                {displayName(winner.name, locale)}
                {election.kind === "bye" ? (
                  <span className="block text-xs text-neutral-600">{L.byeElection}</span>
                ) : null}
              </span>
              <span className="font-medium text-neutral-800">
                {partyShort(winner.party, locale)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

const leadCounts = (segments: ReadonlyArray<AssemblySegment>, locale: Locale) => {
  const counts = new Map<string, number>();
  for (const { leader } of segments) {
    const party = partyShort(leader.party, locale);
    counts.set(party, (counts.get(party) ?? 0) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1]);
};

function Segments({
  segments,
  locale,
}: {
  segments: ReadonlyArray<AssemblySegment>;
  locale: Locale;
}) {
  const L = labels[locale];
  if (segments.length === 0) return null;
  return (
    <section className="mt-7">
      <h2 className="text-sm font-semibold text-neutral-700">{L.segmentsTitle}</h2>
      <p className="mt-1 text-sm text-neutral-900">
        {leadCounts(segments, locale)
          .map(([party, count]) => L.partyLed(party, formatNumber(count, locale)))
          .join(" · ")}
      </p>
      <ul className="mt-2 overflow-hidden rounded-xl bg-white shadow-card">
        {segments.map((segment) => (
          <li
            key={segment.number}
            className="px-3.5 py-3 text-sm [&+&]:shadow-[0_-1px_0_rgba(0,0,0,0.07)]"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
              <p className="font-medium text-neutral-900">
                {segment.constituencyId === null ? (
                  displayName(segment.name, locale)
                ) : (
                  <Link
                    to="/constituencies/$constituencyId"
                    params={{ constituencyId: segment.constituencyId }}
                    className={textLink}
                  >
                    {displayName(segment.name, locale)}
                  </Link>
                )}
              </p>
              <p className="text-neutral-700 tabular-nums">
                {L.aheadBy(formatNumber(segment.leader.votes - segment.runnerUp.votes, locale))}
              </p>
            </div>
            <dl className="mt-1.5 grid gap-x-6 gap-y-1 sm:grid-cols-2">
              <Placed label={L.ledHere} segment={segment} who={segment.leader} locale={locale} />
              <Placed label={L.second} segment={segment} who={segment.runnerUp} locale={locale} />
            </dl>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-neutral-600">{L.segmentsNote}</p>
    </section>
  );
}

function Placed({
  label,
  segment,
  who,
  locale,
}: {
  label: string;
  segment: AssemblySegment;
  who: SegmentCandidate;
  locale: Locale;
}) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-neutral-600">{label}</dt>
      <dd className="flex items-baseline justify-between gap-3 text-neutral-900">
        <span className="min-w-0 break-words">
          {displayName(who.name, locale)}{" "}
          <span className="text-neutral-600">({partyShort(who.party, locale)})</span>
        </span>
        <SourceLink source={segment.source} className={`shrink-0 tabular-nums ${textLink}`}>
          {formatNumber(who.votes, locale)}
        </SourceLink>
      </dd>
    </div>
  );
}
