import { useAtomValue } from "@effect/atom-react";
import {
  electionSummaryAtom,
  formatNumber,
  formatPercent,
  formatPoints,
  formatSeatChange,
  isOnMap,
  labels,
  type Locale,
  localizedName,
  marginPercent,
  partyShort,
  partyText,
} from "@team-republic/client";
import type {
  ConstituencySummary,
  Election,
  ElectionId,
  ElectionSummary,
  House,
  PartyPerformance,
  SeatTurnout,
  SeatWin,
} from "@team-republic/contracts";
import { createFileRoute, Link } from "@tanstack/react-router";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { type ReactNode, useId, useMemo, useState } from "react";
import { PartyLink } from "../../components/party-link.tsx";
import { AsyncResultView } from "../../lib/async-result-view.tsx";
import {
  largestParties,
  listedParties,
  type RankedParty,
  rankedParties,
} from "../../lib/election-history.ts";
import { useLocale } from "../../lib/locale.tsx";
import { displayName } from "../../lib/names.ts";
import { useElectionTitle, usePageTitle } from "../../lib/page-title.ts";
import { seatPage } from "../../lib/seat-page.ts";
import { SourceLink } from "../../lib/source-link.tsx";
import { useRetry } from "../../lib/use-retry.ts";

export const Route = createFileRoute("/elections/$electionId")({
  component: ElectionPage,
});

const buttonLink =
  "flex min-h-11 items-center rounded-xl bg-white px-3.5 py-2 text-sm font-medium text-neutral-800 shadow-card hover:text-neutral-900 hover:shadow-[0_0_0_1px_rgb(0_0_0/0.2)]";

const share = (part: number, whole: number): number => (part / whole) * 100;

const seatsWithoutVoters = ({ seatsWithResult, turnout }: ElectionSummary): number =>
  seatsWithResult - (turnout?.seats ?? 0);

function ElectionPage() {
  const { electionId } = Route.useParams();
  const { locale } = useLocale();
  const L = labels[locale];
  const atom = useMemo(() => electionSummaryAtom(electionId as ElectionId), [electionId]);
  const result = useAtomValue(atom);
  const retry = useRetry(atom);
  const electionTitle = useElectionTitle();
  usePageTitle(
    AsyncResult.isSuccess(result) ? electionTitle(result.value.election) : null,
    L.elections,
  );
  return (
    <div>
      <p>
        <Link
          to="/elections"
          className="inline-flex min-h-11 items-center text-sm text-neutral-600 underline underline-offset-2 hover:text-neutral-900"
        >
          ← {L.elections}
        </Link>
      </p>
      {AsyncResult.isSuccess(result) ? null : <h1 className="sr-only">{L.elections}</h1>}
      <AsyncResultView
        result={result}
        retry={retry}
        locale={locale}
        onSuccess={(summary) => (
          <Summary key={summary.election.id} summary={summary} locale={locale} />
        )}
      />
    </div>
  );
}

function Summary({ summary, locale }: { summary: ElectionSummary; locale: Locale }) {
  const L = labels[locale];
  const electionTitle = useElectionTitle();
  const { election, previousElection, nextElection, houseSeats, seatsWithResult } = summary;
  const parties = rankedParties(summary.parties);
  const mostSeats = Math.max(...parties.map((row) => row.seatsWon));
  const leaders = parties.filter((row) => row.seatsWon === mostSeats);
  const missing = houseSeats - seatsWithResult;
  const { house } = election;
  const turnoutWarning = seatsWithoutVoters(summary) === 0 ? undefined : L.votersMayBeWrong;
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">
        {electionTitle(election)}
      </h1>
      <p className="mt-2 text-lg text-neutral-800">
        {L.mostSeats(
          leaders.map(({ party }) => partyShort(party, locale)).join(", "),
          formatNumber(mostSeats, locale),
          formatNumber(houseSeats, locale),
        )}
      </p>
      {missing === 0 ? null : (
        <p className="mt-1 text-sm text-neutral-600">
          {L.missingSeats(formatNumber(missing, locale), missing)}
        </p>
      )}
      <nav aria-label={L.electionYear} className="mt-3 flex flex-wrap gap-2">
        {previousElection === null ? null : (
          <YearLink election={previousElection}>← {previousElection.year}</YearLink>
        )}
        {nextElection === null ? null : (
          <YearLink election={nextElection}>{nextElection.year} →</YearLink>
        )}
      </nav>

      <Facts summary={summary} locale={locale} />
      <nav aria-label={electionTitle(election)} className="mt-4 flex flex-wrap gap-2">
        {isOnMap(election) ? (
          <Link to="/map" search={{ election: election.id }} className={buttonLink}>
            {L.seeOnMap}
          </Link>
        ) : null}
        {house === "assembly" ? (
          <Link to="/leaderboard" search={{ election: election.id }} className={buttonLink}>
            {L.rankMlasOfElection}
          </Link>
        ) : null}
        <Link
          to={house === "assembly" ? "/" : "/mps"}
          search={{ election: election.id }}
          className={buttonLink}
        >
          {L.seeEveryConstituency}
        </Link>
      </nav>

      <div className="mt-8 grid items-start gap-x-6 gap-y-8 lg:grid-cols-[2fr_3fr]">
        <VotesAndSeats parties={largestParties(parties)} locale={locale} />
        <PartyResults summary={summary} parties={parties} locale={locale} />
      </div>

      <div className="mt-8 grid items-start gap-4 md:grid-cols-2">
        <Wins kind="closest" wins={summary.closestWins} house={house} locale={locale} />
        <Wins kind="margin" wins={summary.largestWins} house={house} locale={locale} />
        <TurnoutList
          title={L.highestTurnout}
          note={turnoutWarning}
          seats={summary.highestTurnout}
          house={house}
          locale={locale}
        />
        <TurnoutList
          title={L.lowestTurnout}
          note={turnoutWarning}
          seats={summary.lowestTurnout}
          house={house}
          locale={locale}
        />
      </div>
      {nextElection === null ? (
        <p className="mt-3 text-xs text-neutral-600">{L.mayNotHoldSeat}</p>
      ) : null}

      <ByeElections summary={summary} locale={locale} />

      <p className="mt-8 text-sm text-neutral-600">
        {L.source}:{" "}
        {summary.sources.map((source, index) => (
          <span key={source.sourceDocumentId}>
            {index === 0 ? null : ", "}
            <SourceLink
              source={source}
              className="inline-block py-3 text-neutral-800 underline decoration-neutral-400 underline-offset-2 hover:decoration-neutral-800"
            >
              {L.electionCommission}, {source.title}
            </SourceLink>
          </span>
        ))}
      </p>
    </>
  );
}

function YearLink({ election, children }: { election: Election; children: ReactNode }) {
  const electionTitle = useElectionTitle();
  return (
    <Link
      to="/elections/$electionId"
      params={{ electionId: election.id }}
      aria-label={electionTitle(election)}
      className={`${buttonLink} tabular-nums`}
    >
      {children}
    </Link>
  );
}

function Fact({ label, value, note }: { label: string; value: string; note?: string | null }) {
  return (
    <div className="min-w-0 p-3.5 shadow-[0_0_0_1px_rgb(0_0_0/0.07)]">
      <dt className="text-[13px] text-neutral-600">{label}</dt>
      <dd className="mt-0.5">
        <span className="block text-lg font-semibold text-neutral-900 tabular-nums sm:text-xl">
          {value}
        </span>
        {note == null ? null : (
          <span className="block text-xs text-neutral-600 tabular-nums">{note}</span>
        )}
      </dd>
    </div>
  );
}

function Facts({ summary, locale }: { summary: ElectionSummary; locale: Locale }) {
  const L = labels[locale];
  const { turnout, women, nota, seatsWithResult, candidates } = summary;
  const unknownVoters = seatsWithoutVoters(summary);
  return (
    <section className="mt-6">
      <dl className="grid grid-cols-2 overflow-hidden rounded-xl bg-white shadow-card md:grid-cols-4">
        <Fact label={L.seats} value={formatNumber(summary.houseSeats, locale)} />
        <Fact label={L.candidates} value={formatNumber(candidates, locale)} />
        {turnout === null ? null : (
          <>
            <Fact
              label={L.registeredVoters}
              value={formatNumber(turnout.electors, locale)}
              note={
                unknownVoters === 0
                  ? null
                  : L.inSeats(
                      formatNumber(turnout.seats, locale),
                      formatNumber(seatsWithResult, locale),
                    )
              }
            />
            <Fact label={L.turnout} value={formatPercent(turnout.percent, locale)} />
          </>
        )}
        <Fact label={L.votesCounted} value={formatNumber(summary.totalVotes, locale)} />
        {nota === null ? null : (
          <Fact
            label={L.nota}
            value={formatPercent(nota.voteShare, locale)}
            note={L.voteCount(formatNumber(nota.votes, locale), nota.votes)}
          />
        )}
        {women === null ? null : (
          <>
            <Fact
              label={L.womenStood}
              value={formatNumber(women.stood, locale)}
              note={L.ofCandidates(formatPercent(share(women.stood, candidates), locale))}
            />
            <Fact
              label={L.womenWon}
              value={formatNumber(women.won, locale)}
              note={L.ofWinners(formatPercent(share(women.won, seatsWithResult), locale))}
            />
          </>
        )}
      </dl>
      <div className="mt-2 max-w-3xl space-y-1 text-xs text-neutral-600">
        <p>{L.turnoutNote}</p>
        {unknownVoters === 0 ? null : (
          <p>{L.votersMisprinted(formatNumber(unknownVoters, locale), unknownVoters)}</p>
        )}
        {women === null ? <p>{L.womenNotRecorded}</p> : null}
      </div>
    </section>
  );
}

const VOTES_COLOR = "bg-neutral-400";

const SEATS_COLOR = "bg-neutral-900";

function ShareBar({
  label,
  percent,
  widest,
  color,
  locale,
}: {
  label: string;
  percent: number;
  widest: number;
  color: string;
  locale: Locale;
}) {
  return (
    <span className="flex items-center gap-2">
      <span className="sr-only">{label}</span>
      <span className="min-w-0 flex-1">
        <span
          aria-hidden
          className={`block h-2.5 rounded-r ${color}`}
          style={{ width: `${share(percent, widest)}%` }}
        />
      </span>
      <span className="w-14 text-right text-sm text-neutral-900 tabular-nums">
        {formatPercent(percent, locale)}
      </span>
    </span>
  );
}

function VotesAndSeats({
  parties,
  locale,
}: {
  parties: ReadonlyArray<RankedParty>;
  locale: Locale;
}) {
  const L = labels[locale];
  const widest = Math.max(...parties.flatMap((row) => [row.voteShare, row.seatShare]));
  return (
    <section className="lg:sticky lg:top-20">
      <h2 className="text-lg font-semibold text-neutral-900">{L.votesAndSeats}</h2>
      <div className="mt-3 rounded-xl bg-white p-3.5 shadow-card">
        <p aria-hidden className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-neutral-700">
          <span className="inline-flex items-center gap-1.5">
            <span className={`size-2.5 rounded-[3px] ${VOTES_COLOR}`} />
            {L.voteShare}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className={`size-2.5 rounded-[3px] ${SEATS_COLOR}`} />
            {L.seatShare}
          </span>
        </p>
        <ul className="mt-3 space-y-3">
          {parties.map((row) => (
            <li key={row.party.id}>
              <span className="text-sm font-semibold text-neutral-900">
                {partyShort(row.party, locale)}
              </span>
              <ShareBar
                label={L.voteShare}
                percent={row.voteShare}
                widest={widest}
                color={VOTES_COLOR}
                locale={locale}
              />
              <ShareBar
                label={L.seatShare}
                percent={row.seatShare}
                widest={widest}
                color={SEATS_COLOR}
                locale={locale}
              />
            </li>
          ))}
        </ul>
      </div>
      <p className="mt-2 text-xs text-neutral-600">{L.votesAndSeatsNote}</p>
    </section>
  );
}

const numberCell = "px-1.5 md:px-2 py-2.5 text-right align-top tabular-nums whitespace-nowrap";

const headCell = "px-1.5 md:px-2 py-2.5 align-bottom font-normal text-neutral-600";

const wideOnly = "max-md:hidden";

const underValue = "block text-xs font-normal text-neutral-600 md:hidden";

function PartyResults({
  summary,
  parties,
  locale,
}: {
  summary: ElectionSummary;
  parties: ReadonlyArray<RankedParty>;
  locale: Locale;
}) {
  const L = labels[locale];
  const titleId = useId();
  const [showAll, setShowAll] = useState(false);
  const { previousElection, nota, totalVotes, seatsWithResult } = summary;
  const main = listedParties(parties);
  const independents = summary.parties.find(({ party }) => party === null);
  const hasChange = previousElection !== null;
  const row = (result: PartyPerformance, name: ReactNode) => (
    <PartyRow
      key={result.party?.id ?? "independents"}
      result={result}
      name={name}
      hasChange={hasChange}
      locale={locale}
    />
  );
  return (
    <section>
      <h2 id={titleId} className="text-lg font-semibold text-neutral-900">
        {L.partyResults}
      </h2>
      <div className="mt-3 rounded-xl bg-white shadow-card">
        <table aria-labelledby={titleId} className="w-full text-sm">
          <thead>
            <tr className="text-right text-[13px]">
              <th scope="col" className={`${headCell} pl-3.5 text-left md:pl-3.5`}>
                {L.party}
              </th>
              <th scope="col" className={`${headCell} ${wideOnly}`}>
                {L.seatsContested}
              </th>
              <th scope="col" className={headCell}>
                {L.seatsWon}
                <span className={underValue}>{L.contested}</span>
                {hasChange ? <span className={underValue}>{L.change}</span> : null}
              </th>
              {hasChange ? (
                <th scope="col" className={`${headCell} ${wideOnly}`}>
                  {L.changeSince(previousElection.year)}
                </th>
              ) : null}
              <th scope="col" className={`${headCell} ${wideOnly}`}>
                {L.votes}
              </th>
              <th scope="col" className={`${headCell} max-md:pr-3.5`}>
                {L.voteShare}
                <span className={underValue}>{L.votes}</span>
                {hasChange ? <span className={underValue}>{L.change}</span> : null}
              </th>
              {hasChange ? (
                <th scope="col" className={`${headCell} md:pr-3.5 ${wideOnly}`}>
                  {L.changeSince(previousElection.year)}
                </th>
              ) : null}
            </tr>
          </thead>
          <tbody className="[&>tr]:border-t [&>tr]:border-neutral-100">
            {(showAll ? parties : main).map((result) =>
              row(
                result,
                <PartyName
                  short={
                    <PartyLink partyId={result.party.id}>
                      {partyShort(result.party, locale)}
                    </PartyLink>
                  }
                  full={
                    result.party.abbreviation === null
                      ? null
                      : localizedName(result.party.name, locale)
                  }
                />,
              ),
            )}
            {independents === undefined
              ? null
              : row(
                  independents,
                  <PartyName
                    short={L.independents}
                    full={L.candidateCount(formatNumber(independents.candidates, locale))}
                  />,
                )}
            {nota === null ? null : (
              <TotalRow
                label={L.nota}
                votes={nota.votes}
                voteShare={nota.voteShare}
                hasChange={hasChange}
                locale={locale}
              />
            )}
            <TotalRow
              label={L.total}
              seats={seatsWithResult}
              votes={totalVotes}
              voteShare={100}
              hasChange={hasChange}
              locale={locale}
            />
          </tbody>
        </table>
        {main.length === parties.length ? null : (
          <button
            type="button"
            aria-expanded={showAll}
            onClick={() => setShowAll(!showAll)}
            className="min-h-11 w-full rounded-b-xl border-t border-neutral-100 px-3.5 text-left text-sm font-medium text-neutral-700 hover:bg-neutral-50 hover:text-neutral-900"
          >
            {showAll ? L.showFewerParties : L.showAllParties(formatNumber(parties.length, locale))}
          </button>
        )}
      </div>
      <div className="mt-2 space-y-1 text-xs text-neutral-600">
        {previousElection === null ? null : (
          <p>
            {L.partyChangeNote(previousElection.year)} {L.allianceNote}
          </p>
        )}
        <p>{L.partyIdentityNote}</p>
        {previousElection !== null && summary.isFirstWithNota ? (
          <p>{L.firstNotaNote(previousElection.year)}</p>
        ) : null}
      </div>
    </section>
  );
}

function PartyName({ short, full }: { short: ReactNode; full: string | null }) {
  return (
    <>
      <span className="font-semibold text-neutral-900">{short}</span>
      {full === null ? null : (
        <span className="block text-xs wrap-anywhere text-neutral-600">{full}</span>
      )}
    </>
  );
}

function PartyRow({
  result,
  name,
  hasChange,
  locale,
}: {
  result: PartyPerformance;
  name: ReactNode;
  hasChange: boolean;
  locale: Locale;
}) {
  const { change } = result;
  const seatChange = change === null ? "–" : formatSeatChange(change.seatsWon, locale);
  const shareChange = change === null ? "–" : formatPoints(change.voteShare, locale);
  const contested = formatNumber(result.seatsContested, locale);
  const votes = formatNumber(result.votes, locale);
  return (
    <tr>
      <th scope="row" className="py-2.5 pr-2 pl-3.5 text-left align-top font-normal">
        {name}
      </th>
      <td className={`${numberCell} ${wideOnly}`}>{contested}</td>
      <td className={`${numberCell} font-semibold`}>
        {formatNumber(result.seatsWon, locale)}
        <span className={underValue}>{contested}</span>
        {hasChange ? <span className={underValue}>{seatChange}</span> : null}
      </td>
      {hasChange ? <td className={`${numberCell} ${wideOnly}`}>{seatChange}</td> : null}
      <td className={`${numberCell} ${wideOnly}`}>{votes}</td>
      <td className={`${numberCell} font-semibold max-md:pr-3.5`}>
        {formatPercent(result.voteShare, locale)}
        <span className={underValue}>{votes}</span>
        {hasChange ? <span className={underValue}>{shareChange}</span> : null}
      </td>
      {hasChange ? <td className={`${numberCell} md:pr-3.5 ${wideOnly}`}>{shareChange}</td> : null}
    </tr>
  );
}

function TotalRow({
  label,
  seats,
  votes,
  voteShare,
  hasChange,
  locale,
}: {
  label: string;
  seats?: number;
  votes: number;
  voteShare: number;
  hasChange: boolean;
  locale: Locale;
}) {
  return (
    <tr>
      <th
        scope="row"
        className="py-2.5 pr-2 pl-3.5 text-left align-top font-normal text-neutral-700"
      >
        {label}
      </th>
      <td className={wideOnly} />
      <td className={numberCell}>{seats === undefined ? null : formatNumber(seats, locale)}</td>
      {hasChange ? <td className={wideOnly} /> : null}
      <td className={`${numberCell} ${wideOnly}`}>{formatNumber(votes, locale)}</td>
      <td className={`${numberCell} max-md:pr-3.5`}>
        {formatPercent(voteShare, locale)}
        <span className={underValue}>{formatNumber(votes, locale)}</span>
      </td>
      {hasChange ? <td className={wideOnly} /> : null}
    </tr>
  );
}

function Card({
  title,
  note,
  children,
}: {
  title: string;
  note?: string | undefined;
  children: ReactNode;
}) {
  return (
    <section className="rounded-xl bg-white p-2 shadow-card">
      <h2 className="px-2 pt-2 font-semibold text-neutral-900">{title}</h2>
      {note === undefined ? null : <p className="px-2 text-[13px] text-neutral-600">{note}</p>}
      <ol className="mt-2">{children}</ol>
    </section>
  );
}

const rowLink = "min-w-0 rounded-lg px-2 py-1.5 hover:bg-neutral-100";

function SeatRow({
  winner,
  constituency,
  house,
  children,
  locale,
}: {
  winner: SeatWin["winner"] | string;
  constituency: ConstituencySummary;
  house: House;
  children?: ReactNode;
  locale: Locale;
}) {
  const L = labels[locale];
  return (
    <li className="grid grid-cols-2 text-sm [&+&]:border-t [&+&]:border-neutral-100">
      {typeof winner === "string" ? (
        <span className="min-w-0 px-2 py-1.5">
          <span className="block font-semibold break-words text-neutral-900">{winner}</span>
          <span className="block text-[13px] text-neutral-600">{L.noPublishedResult}</span>
        </span>
      ) : (
        <Link
          to="/candidates/$candidateId"
          params={{ candidateId: winner.candidateId }}
          className={`${rowLink} pr-1`}
        >
          <span className="block font-semibold break-words text-neutral-900">
            {displayName(winner.name, locale)}
          </span>
          <span
            className="block text-[13px] text-neutral-600"
            title={winner.party === null ? L.independent : partyText(winner.party, locale)}
          >
            {partyShort(winner.party, locale)}
          </span>
        </Link>
      )}
      <Link
        to={seatPage(house)}
        params={{ constituencyId: constituency.id }}
        className={`${rowLink} flex min-h-11 flex-col items-end pl-1 text-right`}
      >
        <span className="max-w-full break-words text-neutral-800">
          {displayName(constituency.name, locale)}
        </span>
        <span className="text-neutral-900 tabular-nums">{children}</span>
      </Link>
    </li>
  );
}

function Wins({
  kind,
  wins,
  house,
  locale,
}: {
  kind: "closest" | "margin";
  wins: ReadonlyArray<SeatWin>;
  house: House;
  locale: Locale;
}) {
  const L = labels[locale];
  const { title, note } = L.leaderboardBoards[kind];
  return (
    <Card title={title} note={note}>
      {wins.map((win) => {
        const { constituency, winner } = win;
        const votes = L.voteCount(formatNumber(win.margin, locale), win.margin);
        const percent = marginPercent(win, locale);
        const [first, second] = kind === "closest" ? [votes, percent] : [percent, votes];
        return (
          <SeatRow
            key={constituency.id}
            winner={winner}
            constituency={constituency}
            house={house}
            locale={locale}
          >
            <span className="font-semibold">{first}</span>{" "}
            <span className="text-[13px] text-neutral-600">{second}</span>
          </SeatRow>
        );
      })}
    </Card>
  );
}

function TurnoutList({
  title,
  note,
  seats,
  house,
  locale,
}: {
  title: string;
  note?: string | undefined;
  seats: ReadonlyArray<SeatTurnout>;
  house: House;
  locale: Locale;
}) {
  const L = labels[locale];
  return (
    <Card title={title} note={note}>
      {seats.map(({ constituency, votes, electors, percent }) => (
        <li key={constituency.id} className="[&+&]:border-t [&+&]:border-neutral-100">
          <Link
            to={seatPage(house)}
            params={{ constituencyId: constituency.id }}
            className={`${rowLink} grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3 text-sm`}
          >
            <span className="font-semibold break-words text-neutral-900">
              {displayName(constituency.name, locale)}
            </span>
            <span className="font-semibold text-neutral-900 tabular-nums">
              {formatPercent(percent, locale)}
            </span>
            <span className="col-span-2 text-[13px] text-neutral-600 tabular-nums">
              {L.votesOfVoters(formatNumber(votes, locale), formatNumber(electors, locale))}
            </span>
          </Link>
        </li>
      ))}
    </Card>
  );
}

function ByeElections({ summary, locale }: { summary: ElectionSummary; locale: Locale }) {
  const L = labels[locale];
  const { byeElections, unpublishedByeElections, byeElectionsSince, election } = summary;
  if (
    byeElections.length === 0 &&
    unpublishedByeElections.length === 0 &&
    byeElectionsSince === null
  ) {
    return null;
  }
  return (
    <section className="mt-8">
      <h2 className="text-lg font-semibold text-neutral-900">{L.byeElectionsInTerm}</h2>
      {byeElections.length + unpublishedByeElections.length === 0 ? null : (
        <ul className="mt-3 max-w-2xl rounded-xl bg-white p-2 text-sm shadow-card">
          {byeElections.map((bye) => (
            <SeatRow
              key={bye.election.id}
              winner={bye.winner}
              constituency={bye.constituency}
              house={election.house}
              locale={locale}
            >
              {bye.election.year}
            </SeatRow>
          ))}
          {unpublishedByeElections.map(({ constituency, member }) => (
            <SeatRow
              key={constituency.id}
              winner={member}
              constituency={constituency}
              house={election.house}
              locale={locale}
            />
          ))}
        </ul>
      )}
      {byeElectionsSince === null ? null : (
        <p className="mt-1 text-xs text-neutral-600">{L.byeElectionsFrom(byeElectionsSince)}</p>
      )}
    </section>
  );
}
