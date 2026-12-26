import { useAtomValue } from "@effect/atom-react";
import {
  candidateProfileAtom,
  detailLabels,
  formatNumber,
  formatPercent,
  labels,
  type Locale,
  partyShort,
  partyText,
  summaryDiffers,
} from "@team-republic/client";
import type {
  Affidavit,
  AffidavitStatement,
  Candidacy,
  ConstituencyId,
  ResultRow,
} from "@team-republic/contracts";
import { Link } from "@tanstack/react-router";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import * as Atom from "effect/reactivity/Atom";
import { type ReactNode, useMemo } from "react";
import { AsyncResultView } from "../lib/async-result-view.tsx";
import { ageAndSex, hasUncheckedFigure, MIN_COMPARED } from "../lib/compare.ts";
import { displayName } from "../lib/names.ts";
import { SourceLink } from "../lib/source-link.tsx";
import { useRetry } from "../lib/use-retry.ts";
import { IncomeTables, PageLink, StatementList, statementsOf } from "./affidavit-details.tsx";
import { CaseList, DeclaredEducation, NoCasesDeclared } from "./affidavit-figures.tsx";
import { DeclaredAmount, NotRead } from "./asset-comparison.tsx";
import { CandidateAvatar } from "./candidate-avatar.tsx";

type ReadAffidavit = Extract<Affidavit, { status: "available" }>;

interface Compared {
  readonly row: ResultRow;
  readonly candidacy: Candidacy;
}

const COLUMNS: Record<number, string> = {
  2: "md:grid-cols-2",
  3: "md:grid-cols-3",
  4: "md:grid-cols-2 lg:grid-cols-4",
};

const textLink =
  "text-neutral-900 underline decoration-neutral-300 underline-offset-2 hover:decoration-neutral-800";
const groupHeading = "mt-10 text-lg font-semibold tracking-tight text-neutral-900";
const smallNote = "mt-1 text-xs text-neutral-600";

const grid = (count: number) =>
  `mt-2 grid gap-px overflow-clip rounded-xl bg-neutral-200 shadow-card ${COLUMNS[count] ?? ""}`;

export function CandidateComparison({
  constituencyId,
  chosen,
  locale,
}: {
  constituencyId: ConstituencyId;
  chosen: ReadonlyArray<ResultRow>;
  locale: Locale;
}) {
  if (chosen.length < MIN_COMPARED) return null;
  return (
    <>
      <Results chosen={chosen} locale={locale} />
      <Profiles constituencyId={constituencyId} chosen={chosen} locale={locale} />
    </>
  );
}

function Results({ chosen, locale }: { chosen: ReadonlyArray<ResultRow>; locale: Locale }) {
  const L = labels[locale];
  return (
    <section>
      <h2 className="mt-7 text-lg font-semibold tracking-tight text-neutral-900">{L.results}</h2>
      <ul className={grid(chosen.length)}>
        {chosen.map((row) => (
          <li key={row.candidateId} className="min-w-0 bg-white p-3.5">
            <div className="flex gap-3 md:flex-col">
              <CandidateAvatar name={row.name} photo={row.photo} locale={locale} size="md" />
              <div className="min-w-0">
                <h3 className="font-medium break-words">
                  <Link
                    to="/candidates/$candidateId"
                    params={{ candidateId: row.candidateId }}
                    className={textLink}
                  >
                    {displayName(row.name, locale)}
                  </Link>
                </h3>
                <p className="mt-0.5 text-sm break-words text-neutral-700">
                  {row.party === null ? L.independent : partyText(row.party, locale)}
                </p>
              </div>
            </div>
            <dl className="mt-3 space-y-1 text-sm">
              <Figure label={L.votes}>
                <SourceLink source={row.source} className={textLink}>
                  {formatNumber(row.totalVotes, locale)}
                </SourceLink>
              </Figure>
              <Figure label={L.voteShare}>
                <SourceLink source={row.source} className={textLink}>
                  {formatPercent(row.voteShare, locale)}
                </SourceLink>
              </Figure>
              <Figure label={L.rank}>
                {formatNumber(row.rank, locale)}
                {row.isWinner ? ` · ${L.winner}` : ""}
              </Figure>
            </dl>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Figure({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-3">
      <dt className="text-xs text-neutral-600">{label}</dt>
      <dd className="font-medium text-neutral-900 tabular-nums">{children}</dd>
    </div>
  );
}

function Profiles({
  constituencyId,
  chosen,
  locale,
}: {
  constituencyId: ConstituencyId;
  chosen: ReadonlyArray<ResultRow>;
  locale: Locale;
}) {
  const atoms = chosen.map(({ candidateId }) => candidateProfileAtom(candidateId));
  const ids = chosen.map(({ candidateId }) => candidateId).join();
  const allAtom = useMemo(
    () => Atom.make((get) => AsyncResult.all(atoms.map((atom) => get(atom)))),
    [ids],
  );
  return (
    <AsyncResultView
      result={useAtomValue(allAtom)}
      retry={useRetry(...atoms)}
      locale={locale}
      notFound={labels[locale].comparisonGone}
      onSuccess={(profiles) => (
        <Declared
          people={chosen.flatMap((row) => {
            const candidacy = profiles
              .find(({ id }) => id === row.candidateId)
              ?.candidacies.find(({ constituency }) => constituency.id === constituencyId);
            return candidacy === undefined ? [] : [{ row, candidacy }];
          })}
          locale={locale}
        />
      )}
    />
  );
}

function Topic({
  title,
  note,
  people,
  level = 3,
  locale,
  children,
}: {
  title: string;
  note?: string | undefined;
  people: ReadonlyArray<Compared>;
  level?: 2 | 3;
  locale: Locale;
  children: (person: Compared) => ReactNode;
}) {
  const Heading = level === 2 ? "h2" : "h3";
  return (
    <section className="mt-6">
      <Heading className="text-sm font-semibold text-neutral-700">{title}</Heading>
      {note === undefined ? null : <p className={smallNote}>{note}</p>}
      <ul className={grid(people.length)}>
        {people.map((person) => (
          <li key={person.row.candidateId} className="min-w-0 bg-white text-sm">
            <p className="sticky top-24 bg-white px-3.5 pt-3 pb-1 text-xs break-words text-neutral-600 sm:top-14">
              <span className="font-medium text-neutral-800">
                {displayName(person.row.name, locale)}
              </span>{" "}
              · {partyShort(person.row.party, locale)}
            </p>
            <div className="px-3.5 pb-3 break-words text-neutral-900">{children(person)}</div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Declared({ people, locale }: { people: ReadonlyArray<Compared>; locale: Locale }) {
  const L = labels[locale];
  const D = detailLabels[locale];
  const held = people.filter(({ candidacy }) => candidacy.affidavit.status === "available");
  const unchecked = held.filter(({ candidacy }) => hasUncheckedFigure(candidacy.affidavit));
  const hasDetails = held.some(
    ({ candidacy: { affidavit } }) =>
      affidavit.status === "available" && affidavit.details !== null,
  );
  const topic = (
    title: string,
    figure: (affidavit: ReadAffidavit, person: Compared) => ReactNode,
    note?: string,
  ) => (
    <Topic title={title} people={people} locale={locale} note={note}>
      {(person) => {
        const { affidavit } = person.candidacy;
        return affidavit.status === "not_available" ? (
          <span className="text-xs text-neutral-500">{L.noAffidavit}</span>
        ) : (
          figure(affidavit, person)
        );
      }}
    </Topic>
  );

  return (
    <>
      <Topic title={L.ageAndSex} level={2} people={people} locale={locale}>
        {({ candidacy }) => {
          const text = ageAndSex(candidacy, locale);
          return text === null ? (
            <span className="text-xs text-neutral-500">{L.nameNotInSource}</span>
          ) : (
            <>
              <SourceLink source={candidacy.source} className={textLink}>
                {text}
              </SourceLink>
              {candidacy.age === null ? (
                <span className="block text-xs text-neutral-500">{L.ageNotInReport}</span>
              ) : null}
            </>
          );
        }}
      </Topic>

      <h2 className={groupHeading}>{L.affidavit}</h2>
      {held.length === 0 ? (
        <p className="mt-1 text-sm text-neutral-700">{L.affidavitNotAvailable}</p>
      ) : (
        <>
          {unchecked.length === 0 ? null : (
            <p className={smallNote}>
              {unchecked.length === held.length
                ? null
                : `${unchecked.map(({ row }) => displayName(row.name, locale)).join(", ")}: `}
              {L.affidavitUnreviewed}
            </p>
          )}
          {topic(L.education, ({ education, document }) =>
            education === null ? (
              <NotRead document={document} locale={locale} />
            ) : (
              <DeclaredEducation education={education} locale={locale} />
            ),
          )}
          {topic(
            L.assets,
            (affidavit, { row }) => (
              <>
                <DeclaredAmount money={affidavit.assets} declared={affidavit} locale={locale} />
                <DetailsDiffer affidavit={affidavit} row={row} locale={locale} />
              </>
            ),
            L.familyTogether,
          )}
          {topic(L.liabilities, (affidavit) => (
            <DeclaredAmount money={affidavit.liabilities} declared={affidavit} locale={locale} />
          ))}
          {topic(L.criminalCases, ({ criminalCases, document }) => {
            switch (criminalCases.status) {
              case "not_read":
                return <NotRead document={document} locale={locale} />;
              case "none_declared":
                return <NoCasesDeclared source={criminalCases.source} locale={locale} />;
              case "declared":
                return <CaseList cases={criminalCases.cases} locale={locale} />;
            }
          })}
          {hasDetails ? (
            <>
              <h2 className={groupHeading}>{L.professionAndIncome}</h2>
              <p className={smallNote}>{L.affidavitUnreviewed}</p>
              {topic(D.statement.profession, (affidavit) => (
                <Statement kind="profession" affidavit={affidavit} locale={locale} />
              ))}
              {topic(
                D.income,
                (affidavit) => (
                  <Income affidavit={affidavit} locale={locale} />
                ),
                D.incomeNote,
              )}
            </>
          ) : null}
          {topic(L.fullAffidavit, ({ document }) => (
            <SourceLink source={document} className={textLink}>
              {L.affidavitPdf}
            </SourceLink>
          ))}
          <WordsMean locale={locale} />
        </>
      )}
    </>
  );
}

function DetailsDiffer({
  affidavit,
  row,
  locale,
}: {
  affidavit: ReadAffidavit;
  row: ResultRow;
  locale: Locale;
}) {
  const L = labels[locale];
  const summary = {
    assets: affidavit.assets?.rupees ?? null,
    loans: affidavit.liabilities?.rupees ?? null,
  };
  if (affidavit.details === null || !summaryDiffers(affidavit.details, summary)) return null;
  return (
    <p className="mt-1 text-xs text-neutral-700">
      {L.detailsDiffer}{" "}
      <Link
        to="/candidates/$candidateId"
        params={{ candidateId: row.candidateId }}
        className={textLink}
      >
        {L.mpFullAffidavit}
      </Link>
    </p>
  );
}

function Statement({
  affidavit,
  kind,
  locale,
}: {
  affidavit: ReadAffidavit;
  kind: AffidavitStatement["kind"];
  locale: Locale;
}) {
  const { first, said } = statementsOf(affidavit.details?.statements ?? [], kind);
  if (first === undefined) return <NotRead document={affidavit.document} locale={locale} />;
  return (
    <>
      {said.length === 0 ? (
        detailLabels[locale].nothingDeclared
      ) : (
        <StatementList said={said} locale={locale} />
      )}{" "}
      <PageLink document={affidavit.document} page={first.page} locale={locale} />
    </>
  );
}

function Income({ affidavit, locale }: { affidavit: ReadAffidavit; locale: Locale }) {
  const income = affidavit.details?.income ?? null;
  if (income === null) return <NotRead document={affidavit.document} locale={locale} />;
  return (
    <>
      {income.rows.length === 0 ? (
        detailLabels[locale].nothingDeclared
      ) : (
        <div className="space-y-3">
          <IncomeTables rows={income.rows} locale={locale} />
        </div>
      )}{" "}
      <PageLink document={affidavit.document} page={income.page} locale={locale} />
    </>
  );
}

function WordsMean({ locale }: { locale: Locale }) {
  const L = labels[locale];
  return (
    <section className="mt-8 text-xs text-neutral-700">
      <h2 className="text-sm font-semibold">{L.wordsMean}</h2>
      <dl className="mt-1 space-y-2">
        {[
          [L.notRead, L.notReadMeans],
          [L.noAffidavit, L.noAffidavitMeans],
          [L.noCasesDeclared, L.noneDeclaredMeans],
          [`₹${formatNumber(0, locale)}`, L.nilMeans],
        ].map(([word, meaning]) => (
          <div key={word}>
            <dt className="font-medium text-neutral-900">{word}</dt>
            <dd>{meaning}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
