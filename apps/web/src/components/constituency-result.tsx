import {
  compareAssets,
  formatDate,
  formatNumber,
  formatPercent,
  labels,
  type Locale,
  partyShort,
  partyText,
  type SeatMember,
} from "@team-republic/client";
import {
  type ConstituencyResult,
  type ConstituencySummary,
  districtSlug,
  type Election,
  type LaterByeElection,
  type ResultRow,
  type SeatVacancy,
} from "@team-republic/contracts";
import { Link } from "@tanstack/react-router";
import { useRef } from "react";
import { MIN_COMPARED } from "../lib/compare.ts";
import { displayName } from "../lib/names.ts";
import { useElectionTitle } from "../lib/page-title.ts";
import { SourceLink } from "../lib/source-link.tsx";
import { AssetComparisonTable } from "./asset-comparison.tsx";
import { CandidateAvatar } from "./candidate-avatar.tsx";
import { GuideLink } from "./guide-link.tsx";
import { PartyLink } from "./party-link.tsx";
import { quietButton, ShareResult } from "./share-result.tsx";

const numberLink =
  "text-neutral-900 underline decoration-neutral-300 underline-offset-2 hover:decoration-neutral-800";

export function ConstituencyHeading({
  election,
  constituency,
  locale,
  titleId,
  level = 1,
}: {
  election: Election;
  constituency: ConstituencySummary;
  locale: Locale;
  titleId?: string;
  level?: 1 | 2;
}) {
  const L = labels[locale];
  const electionTitle = useElectionTitle();
  const reservation = constituency.reservation;
  const Heading = level === 2 ? "h2" : "h1";
  return (
    <div>
      <p className="text-sm text-neutral-600">{electionTitle(election)}</p>
      <Heading
        id={titleId}
        className="mt-1 flex items-baseline gap-2.5 text-2xl font-semibold tracking-tight text-neutral-900"
      >
        <span className="text-base font-semibold text-neutral-500 tabular-nums">
          {formatNumber(constituency.number, locale)}
        </span>
        <span className="min-w-0">{displayName(constituency.name, locale)}</span>
      </Heading>
      {constituency.district !== null || (reservation !== null && reservation !== "GEN") ? (
        <p className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-neutral-700">
          {constituency.district === null || constituency.district.en === null ? null : (
            <Link
              to="/districts/$district"
              params={{ district: districtSlug(constituency.district.en) }}
              className="group -my-2.5 flex min-h-11 items-center"
            >
              <span className="rounded-full bg-neutral-100 px-2.5 py-1 underline decoration-neutral-400 underline-offset-2 group-hover:bg-neutral-200">
                {L.districtName(displayName(constituency.district, locale))}
              </span>
            </Link>
          )}
          {reservation !== null && reservation !== "GEN" ? (
            <span className="rounded-full bg-neutral-100 px-2.5 py-1">
              {L.reserved[reservation]}{" "}
              <GuideLink topic="reserved" subject={L.reserved[reservation]} locale={locale} />
            </span>
          ) : null}
        </p>
      ) : null}
    </div>
  );
}

export function ConstituencyResultBody({
  data,
  member = null,
  locale,
  level = 1,
}: {
  data: ConstituencyResult;
  member?: SeatMember | null;
  locale: Locale;
  level?: 1 | 2;
}) {
  const SectionHeading = level === 2 ? "h3" : "h2";
  const L = labels[locale];
  const source = data.source;
  const winner = data.candidates.find((row) => row.isWinner) ?? null;
  const comparison = compareAssets(data.candidates);
  const comparisonHeading = useRef<HTMLHeadingElement>(null);
  const showComparison = () => {
    comparisonHeading.current?.focus({ preventScroll: true });
    comparisonHeading.current?.scrollIntoView({ block: "start" });
  };

  return (
    <div className="mt-5">
      {data.vacancy !== null ? <VacancyNotice vacancy={data.vacancy} locale={locale} /> : null}
      {data.laterByeElections.length > 0 ? (
        <LaterByeElections
          entries={data.laterByeElections}
          isVacant={data.vacancy !== null}
          locale={locale}
        />
      ) : null}
      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl bg-black/[0.07] shadow-card sm:grid-cols-3">
        <div className="col-span-2 min-w-0 bg-white px-3.5 py-3 sm:col-span-1">
          <dt className="text-xs text-neutral-600">{L.winner}</dt>
          <dd className="font-semibold break-words text-neutral-900">
            {winner !== null ? displayName(winner.name, locale) : "—"}
          </dd>
          {winner !== null ? (
            <dd className="text-xs break-words text-neutral-600">
              {winner.party === null ? (
                L.independent
              ) : (
                <PartyLink partyId={winner.party.id} className="inline-block py-1">
                  {partyShort(winner.party, locale)}
                </PartyLink>
              )}
            </dd>
          ) : null}
        </div>
        <div className="min-w-0 bg-white px-3.5 py-3">
          <dt className="text-xs text-neutral-600">{L.margin}</dt>
          <dd className="font-semibold tabular-nums">
            {data.margin != null ? (
              <SourceLink source={source} className={numberLink}>
                {formatNumber(data.margin, locale)}
              </SourceLink>
            ) : (
              "—"
            )}
          </dd>
        </div>
        <div className="min-w-0 bg-white px-3.5 py-3">
          <dt className="text-xs text-neutral-600">{L.totalVotes}</dt>
          <dd className="font-semibold tabular-nums">
            <SourceLink source={source} className={numberLink}>
              {formatNumber(data.totalVotes, locale)}
            </SourceLink>
          </dd>
        </div>
      </dl>
      {data.election.house === "lok_sabha" && member === null ? null : (
        <div className="mt-3 flex flex-wrap gap-2 *:min-h-11">
          <ShareResult data={data} member={member} locale={locale} />
          {data.election.house === "assembly" && data.candidates.length >= MIN_COMPARED ? (
            <Link
              to="/constituencies/$constituencyId/compare"
              params={{ constituencyId: data.constituency.id }}
              className={`inline-flex items-center ${quietButton}`}
            >
              {L.compareCandidates}
            </Link>
          ) : null}
        </div>
      )}

      <div className="mt-6 mb-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <SectionHeading className="text-sm font-semibold text-neutral-700">
          {L.results}
        </SectionHeading>
        {comparison === null ? null : (
          <button
            type="button"
            onClick={showComparison}
            className="cursor-pointer text-sm text-neutral-600 underline decoration-neutral-300 underline-offset-2 hover:text-neutral-900 hover:decoration-neutral-800"
          >
            {L.compareLink} <span aria-hidden>↓</span>
          </button>
        )}
      </div>
      <ol className="overflow-hidden rounded-xl bg-white shadow-card">
        {data.candidates.map((row) => (
          <CandidateItem key={row.candidateId} row={row} locale={locale} />
        ))}
      </ol>

      {data.notaVotes != null ? (
        <p className="mt-2 flex items-baseline justify-between gap-3 px-3.5 py-2 text-sm text-neutral-700">
          <span>
            {L.nota} <GuideLink topic="nota" subject={L.nota} locale={locale} />
          </span>
          <SourceLink source={source} className={`${numberLink} tabular-nums`}>
            {formatNumber(data.notaVotes, locale)}
          </SourceLink>
        </p>
      ) : null}

      {comparison === null ? null : (
        <AssetComparisonTable
          ref={comparisonHeading}
          comparison={comparison}
          locale={locale}
          level={level === 2 ? 3 : 2}
        />
      )}
    </div>
  );
}

export const noticeBox =
  "mb-5 rounded-xl bg-amber-50 px-3.5 py-3 text-sm text-neutral-900 shadow-[0_0_0_1px_rgb(217_119_6/0.3)]";

function VacancyNotice({ vacancy, locale }: { vacancy: SeatVacancy; locale: Locale }) {
  const L = labels[locale];
  return (
    <section aria-label={L.vacantTag} className={noticeBox}>
      <p className="font-medium">{L.seatIsVacant(vacancy.member, vacancy.reason)}</p>
      <p className="mt-1 text-xs text-neutral-700">
        <SourceLink source={vacancy.check.source} className={numberLink}>
          {L.vacancyChecked(formatDate(vacancy.check.checkedAt, locale))}
        </SourceLink>
        {" · "}
        <GuideLink topic="bye-election" subject={L.vacantTag} locale={locale} />
      </p>
    </section>
  );
}

function LaterByeElections({
  entries,
  isVacant,
  locale,
}: {
  entries: ReadonlyArray<LaterByeElection>;
  isVacant: boolean;
  locale: Locale;
}) {
  const L = labels[locale];
  return (
    <section aria-label={L.byeElection} className={noticeBox}>
      <p>
        {entries[0]?.election.house === "lok_sabha"
          ? L.replacedByLokSabhaByeElection
          : L.replacedByByeElection}
      </p>
      <ul className="mt-2 space-y-1">
        {entries.map((entry, index) => (
          <li key={entry.election.id}>
            <Link
              to={
                entry.election.house === "lok_sabha"
                  ? "/mps/$constituencyId"
                  : "/constituencies/$constituencyId"
              }
              params={{ constituencyId: entry.constituencyId }}
              className="underline decoration-neutral-400 underline-offset-2 hover:decoration-neutral-800"
            >
              {L.byeElection} {entry.election.year}
            </Link>
            {": "}
            {entry.winner === null ? (
              L.byeElectionNoWinner
            ) : (
              <>
                <span className="font-medium">{displayName(entry.winner.name, locale)}</span>
                {" ("}
                {entry.winner.party === null
                  ? L.independent
                  : partyText(entry.winner.party, locale)}
                {")"}
              </>
            )}
            {!isVacant && index === entries.length - 1 && entry.winner !== null ? (
              <span className="ml-2 inline-block rounded px-1.5 py-px text-[11px] font-semibold text-neutral-800 shadow-[inset_0_0_0_1px_rgb(0_0_0/0.3)]">
                {L.restOfTermMember}
              </span>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}

function CandidateItem({ row, locale }: { row: ResultRow; locale: Locale }) {
  const L = labels[locale];
  const share = Math.min(100, Math.max(0, row.voteShare));

  return (
    <li className="grid grid-cols-[1.25rem_2rem_minmax(0,1fr)_4rem] items-center gap-x-2.5 px-3 min-[24rem]:grid-cols-[1.25rem_2rem_minmax(0,1fr)_6.5rem] sm:gap-x-3 sm:px-3.5 py-2.5 [&+&]:shadow-[0_-1px_0_rgba(0,0,0,0.07)] sm:grid-cols-[1.25rem_2rem_minmax(0,1fr)_9rem]">
      <span className="text-right text-xs text-neutral-500 tabular-nums">
        <span className="sr-only">{L.rank} </span>
        {formatNumber(row.rank, locale)}
      </span>
      <CandidateAvatar name={row.name} photo={row.photo} locale={locale} size="sm" />
      <div className="min-w-0">
        <p className="break-words">
          <Link
            to="/candidates/$candidateId"
            params={{ candidateId: row.candidateId }}
            className="font-medium text-neutral-900 underline decoration-neutral-300 underline-offset-2 hover:decoration-neutral-800"
          >
            {displayName(row.name, locale)}
          </Link>{" "}
          {row.isWinner ? (
            <span className="inline-block rounded px-1.5 py-px align-[1px] text-[11px] font-semibold whitespace-nowrap text-neutral-900 shadow-[inset_0_0_0_1px_rgba(0,0,0,0.3)]">
              {L.winner}
            </span>
          ) : null}
        </p>
        <p className="text-xs break-words text-neutral-600">
          {row.party !== null ? (
            <PartyLink
              partyId={row.party.id}
              className="-mb-1 block w-fit max-w-full truncate py-1"
            >
              {row.party.abbreviation === null ? null : (
                <>
                  <span className="font-medium text-neutral-800">{row.party.abbreviation}</span>{" "}
                  ·{" "}
                </>
              )}
              {displayName(row.party.name, locale)}
            </PartyLink>
          ) : (
            L.independent
          )}
        </p>
      </div>
      <div className="grid items-center gap-x-2 gap-y-1 tabular-nums min-[24rem]:grid-cols-[1fr_auto]">
        <span className="text-right text-sm font-medium min-[24rem]:col-span-2">
          <span className="sr-only">{L.votes}: </span>
          <SourceLink source={row.source} className={numberLink}>
            {formatNumber(row.totalVotes, locale)}
          </SourceLink>
        </span>
        <span
          aria-hidden
          className="h-1 overflow-hidden rounded-full bg-neutral-200 max-[24rem]:hidden"
        >
          <span
            className={`block h-full rounded-full ${row.isWinner ? "bg-neutral-700" : "bg-neutral-400"}`}
            style={{ width: `${share}%` }}
          />
        </span>
        <span className="min-w-[3.25rem] text-right text-xs text-neutral-600">
          <span className="sr-only">{L.voteShare}: </span>
          <SourceLink source={row.source} className="hover:text-neutral-900">
            {formatPercent(row.voteShare, locale)}
          </SourceLink>
        </span>
      </div>
    </li>
  );
}
