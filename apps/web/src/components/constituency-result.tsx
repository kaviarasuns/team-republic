import { formatNumber, formatPercent, labels, type Locale, partyText } from "@team-republic/client";
import type {
  ConstituencyResult,
  ConstituencySummary,
  Election,
  LaterByeElection,
  ResultRow,
} from "@team-republic/contracts";
import { Link } from "@tanstack/react-router";
import { displayName } from "../lib/names.ts";
import { SourceLink } from "../lib/source-link.tsx";
import { CandidateAvatar } from "./candidate-avatar.tsx";

const numberLink =
  "text-neutral-900 underline decoration-neutral-300 underline-offset-2 hover:decoration-neutral-800";

/**
 * Election, number and name of one constituency. Takes the summary rather
 * than the full result, so the side panel can show it before the result loads.
 */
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
  /** 2 inside the side panel, which sits over a page that has its own h1. */
  level?: 1 | 2;
}) {
  const L = labels[locale];
  const reservation = constituency.reservation;
  const Heading = level === 2 ? "h2" : "h1";
  return (
    <header>
      <p className="text-sm text-neutral-600">
        {displayName(election.name, locale)} ({election.year})
      </p>
      <Heading
        id={titleId}
        className="mt-1 flex items-baseline gap-2.5 text-2xl font-semibold tracking-tight text-neutral-900"
      >
        <span className="text-base font-semibold text-neutral-500 tabular-nums">
          {formatNumber(constituency.number, locale)}
        </span>
        <span>{displayName(constituency.name, locale)}</span>
      </Heading>
      {constituency.district !== null || (reservation !== null && reservation !== "GEN") ? (
        <p className="mt-2 flex flex-wrap gap-1.5 text-xs text-neutral-700">
          {constituency.district !== null ? (
            <span className="rounded-full bg-neutral-100 px-2.5 py-1">
              {displayName(constituency.district, locale)}
            </span>
          ) : null}
          {reservation !== null && reservation !== "GEN" ? (
            <span className="rounded-full bg-neutral-100 px-2.5 py-1">
              {L.reserved[reservation]}
            </span>
          ) : null}
        </p>
      ) : null}
    </header>
  );
}

/**
 * Later bye-election winners (when any), headline figures, then every
 * candidate in rank order, then NOTA. Every number links to its source.
 */
export function ConstituencyResultBody({
  data,
  locale,
  level = 1,
}: {
  data: ConstituencyResult;
  locale: Locale;
  /** Level of the constituency heading above; section headings go one below it. */
  level?: 1 | 2;
}) {
  const SectionHeading = level === 2 ? "h3" : "h2";
  const L = labels[locale];
  const source = data.source;
  const winner = data.candidates.find((row) => row.isWinner) ?? null;

  return (
    <div className="mt-5">
      {data.laterByeElections.length > 0 ? (
        <LaterByeElections entries={data.laterByeElections} locale={locale} />
      ) : null}
      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl bg-black/[0.07] shadow-card sm:grid-cols-3">
        <div className="col-span-2 min-w-0 bg-white px-3.5 py-3 sm:col-span-1">
          <dt className="text-xs text-neutral-600">{L.winner}</dt>
          <dd className="truncate font-semibold text-neutral-900">
            {winner !== null ? displayName(winner.name, locale) : "—"}
          </dd>
          {winner !== null ? (
            <dd className="truncate text-xs text-neutral-600">
              {winner.party === null
                ? L.independent
                : (winner.party.abbreviation ?? displayName(winner.party.name, locale))}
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

      <SectionHeading className="mt-6 mb-2 text-sm font-semibold text-neutral-700">
        {L.results}
      </SectionHeading>
      <ol className="overflow-hidden rounded-xl bg-white shadow-card">
        {data.candidates.map((row) => (
          <CandidateItem key={row.candidateId} row={row} locale={locale} />
        ))}
      </ol>

      {data.notaVotes != null ? (
        <p className="mt-2 flex items-baseline justify-between gap-3 px-3.5 py-2 text-sm text-neutral-700">
          <span>{L.nota}</span>
          <SourceLink source={source} className={`${numberLink} tabular-nums`}>
            {formatNumber(data.notaVotes, locale)}
          </SourceLink>
        </p>
      ) : null}
    </div>
  );
}

/**
 * Bye-elections that later filled this seat in the same term. The last winner
 * held it for the rest of the term; in the current term, that is the sitting member.
 */
function LaterByeElections({
  entries,
  locale,
}: {
  entries: ReadonlyArray<LaterByeElection>;
  locale: Locale;
}) {
  const L = labels[locale];
  return (
    <section
      aria-label={L.byeElection}
      className="mb-5 rounded-xl bg-amber-50 px-3.5 py-3 text-sm text-neutral-900 shadow-[0_0_0_1px_rgb(217_119_6/0.3)]"
    >
      <p>{L.replacedByByeElection}</p>
      <ul className="mt-2 space-y-1">
        {entries.map((entry, index) => (
          <li key={entry.election.id}>
            <Link
              to="/constituencies/$constituencyId"
              params={{ constituencyId: entry.constituencyId }}
              className="underline decoration-neutral-400 underline-offset-2 hover:decoration-neutral-800"
            >
              {/* A year, not a count: no digit grouping ("2024", not "2,024"). */}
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
            {index === entries.length - 1 && entry.winner !== null ? (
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
    <li className="grid grid-cols-[1.25rem_2rem_minmax(0,1fr)_6.5rem] items-center gap-3 px-3.5 py-2.5 [&+&]:shadow-[0_-1px_0_rgba(0,0,0,0.07)] sm:grid-cols-[1.25rem_2rem_minmax(0,1fr)_9rem]">
      <span className="text-right text-xs text-neutral-500 tabular-nums">
        <span className="sr-only">{L.rank} </span>
        {formatNumber(row.rank, locale)}
      </span>
      <CandidateAvatar name={row.name} photo={row.photo} locale={locale} size="sm" />
      <div className="min-w-0">
        {/* Inline flow: the name wraps between words, and the badge follows it. */}
        <p className="break-words">
          <Link
            to="/candidates/$candidateId"
            params={{ candidateId: row.candidateId }}
            className="font-medium text-neutral-900 underline decoration-neutral-300 underline-offset-2 hover:decoration-neutral-800"
          >
            {displayName(row.name, locale)}
          </Link>
          {row.isWinner ? (
            <span className="ml-2 inline-block rounded px-1.5 py-px align-[1px] text-[11px] font-semibold whitespace-nowrap text-neutral-900 shadow-[inset_0_0_0_1px_rgba(0,0,0,0.3)]">
              {L.winner}
            </span>
          ) : null}
        </p>
        <p className="truncate text-xs text-neutral-600">
          {row.party !== null ? (
            <>
              {row.party.abbreviation === null ? null : (
                <>
                  <span className="font-medium text-neutral-800">{row.party.abbreviation}</span>{" "}
                  ·{" "}
                </>
              )}
              {displayName(row.party.name, locale)}
            </>
          ) : (
            L.independent
          )}
        </p>
      </div>
      <div className="grid grid-cols-[1fr_auto] items-center gap-x-2 gap-y-1 tabular-nums">
        <span className="col-span-2 text-right text-sm font-medium">
          <span className="sr-only">{L.votes}: </span>
          <SourceLink source={row.source} className={numberLink}>
            {formatNumber(row.totalVotes, locale)}
          </SourceLink>
        </span>
        <span aria-hidden className="h-1 overflow-hidden rounded-full bg-neutral-200">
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
