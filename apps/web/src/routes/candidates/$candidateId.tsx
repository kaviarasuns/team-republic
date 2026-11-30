import { useAtomValue } from "@effect/atom-react";
import {
  candidateProfileAtom,
  formatNumber,
  formatPercent,
  labels,
  partyText,
} from "@team-republic/client";
import type {
  Affidavit,
  Candidacy,
  CandidateId,
  CandidateProfile,
  SourceRef,
} from "@team-republic/contracts";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { CandidateAvatar } from "../../components/candidate-avatar.tsx";
import { ReportPhotoForm } from "../../components/report-photo-form.tsx";
import { AsyncResultView } from "../../lib/async-result-view.tsx";
import { useLocale } from "../../lib/locale.tsx";
import { displayName } from "../../lib/names.ts";
import { SourceLink } from "../../lib/source-link.tsx";

export const Route = createFileRoute("/candidates/$candidateId")({
  component: CandidateProfilePage,
});

function CandidateProfilePage() {
  const { candidateId } = Route.useParams();
  const { locale } = useLocale();
  const L = labels[locale];
  const profileAtom = useMemo(
    () => candidateProfileAtom(candidateId as CandidateId),
    [candidateId],
  );
  const result = useAtomValue(profileAtom);

  return (
    <div>
      <AsyncResultView
        result={result}
        locale={locale}
        onSuccess={(profile) => (
          <>
            <h1 className="mb-6 text-2xl font-semibold text-neutral-900">
              {displayName(profile.name, locale)}
            </h1>
            <ul className="space-y-8 list-none p-0">
              {profile.candidacies.map((candidacy) => (
                <CandidacyBlock
                  key={`${candidacy.election.id}-${candidacy.constituency.id}`}
                  candidacy={candidacy}
                  name={profile.name}
                  locale={locale}
                />
              ))}
            </ul>
          </>
        )}
      />
      <p className="mt-6">
        <Link to="/" className="text-sm text-neutral-600 underline hover:text-neutral-900">
          ← {L.constituencies}
        </Link>
      </p>
    </div>
  );
}

function CandidacyBlock({
  candidacy,
  name,
  locale,
}: {
  candidacy: Candidacy;
  name: CandidateProfile["name"];
  locale: keyof typeof labels;
}) {
  return (
    <li className="flex flex-col gap-4 rounded-lg border border-neutral-200 bg-white p-4 sm:flex-row">
      <PhotoBlock candidacy={candidacy} name={name} locale={locale} />
      <div className="min-w-0 flex-1">
        <CandidacyDetails candidacy={candidacy} locale={locale} />
      </div>
    </li>
  );
}

/**
 * The candidacy's photo with its credit and the report form, or the
 * placeholder with a way for the candidate to send one. "View on ECI" links
 * to the candidate's affidavit-portal page either way.
 */
function PhotoBlock({
  candidacy,
  name,
  locale,
}: {
  candidacy: Candidacy;
  name: CandidateProfile["name"];
  locale: keyof typeof labels;
}) {
  const L = labels[locale];
  const [hidden, setHidden] = useState(false);
  const photo = hidden ? null : candidacy.photo;
  const linkClass =
    "underline decoration-neutral-400 underline-offset-2 hover:text-neutral-900 hover:decoration-neutral-800";

  return (
    <div className="w-32 shrink-0 text-xs text-neutral-600">
      <CandidateAvatar name={name} photo={photo} locale={locale} size="lg" />
      {photo !== null ? (
        <p className="mt-2">
          <a
            href={photo.sourcePageUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={linkClass}
          >
            {photo.credit}
          </a>
          {photo.licence.url ? (
            <>
              {" · "}
              <a
                href={photo.licence.url}
                target="_blank"
                rel="noopener noreferrer license"
                className={linkClass}
              >
                {L.licence}
              </a>
            </>
          ) : null}
        </p>
      ) : (
        <p className="mt-2">
          {L.noLicensedPhoto}{" "}
          <Link to="/photos" hash="send" className={linkClass}>
            {L.sendPhoto}
          </Link>
        </p>
      )}
      {candidacy.eciProfileUrl ? (
        <p className="mt-2">
          <a
            href={candidacy.eciProfileUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={linkClass}
          >
            {L.viewOnEci}
          </a>
        </p>
      ) : null}
      {/* After a report the refetched profile has no photo, so the form would
          unmount; the confirmation lives here instead. */}
      {hidden ? (
        <p className="mt-2 text-sm text-neutral-700" role="status">
          {L.reportThanks}
        </p>
      ) : candidacy.photo !== null ? (
        <ReportPhotoForm
          photoId={candidacy.photo.id}
          locale={locale}
          onReported={() => setHidden(true)}
        />
      ) : null}
    </div>
  );
}

function CandidacyDetails({
  candidacy,
  locale,
}: {
  candidacy: Candidacy;
  locale: keyof typeof labels;
}) {
  const L = labels[locale];

  return (
    <>
      <h2 className="text-lg font-semibold text-neutral-900">
        <Link
          to="/constituencies/$constituencyId"
          params={{ constituencyId: candidacy.constituency.id }}
          className="underline decoration-neutral-300 underline-offset-2 hover:decoration-neutral-800"
        >
          {displayName(candidacy.constituency.name, locale)}
        </Link>
      </h2>
      <p className="mt-1 text-sm text-neutral-600">
        {displayName(candidacy.election.name, locale)} ({candidacy.election.year}){" · "}
        {candidacy.party ? partyText(candidacy.party, locale) : L.independent}
      </p>
      <p className="mt-2 text-sm text-neutral-800">
        {L.votes}:{" "}
        <SourceLink source={candidacy.source}>
          {formatNumber(candidacy.totalVotes, locale)}
        </SourceLink>
        {" · "}
        {L.voteShare}:{" "}
        <SourceLink source={candidacy.source}>
          {formatPercent(candidacy.voteShare, locale)}
        </SourceLink>
        {candidacy.isWinner ? (
          <span className="ml-2 inline-block rounded border border-neutral-400 px-1.5 py-0.5 text-xs font-medium">
            {L.winner}
          </span>
        ) : null}
      </p>
      <AffidavitBlock affidavit={candidacy.affidavit} locale={locale} />
    </>
  );
}

function AffidavitBlock({
  affidavit,
  locale,
}: {
  affidavit: Affidavit;
  locale: keyof typeof labels;
}) {
  const L = labels[locale];

  if (affidavit.status === "not_available") {
    return <p className="mt-4 text-sm text-neutral-600">{L.affidavitNotAvailable}</p>;
  }

  const pageNote = (source: SourceRef) =>
    source.page == null ? null : <span className="text-neutral-500"> ({L.page(source.page)})</span>;
  const notRead = <span className="text-neutral-500">{L.notReadYet}</span>;
  const anyFigure =
    affidavit.assets !== null ||
    affidavit.liabilities !== null ||
    affidavit.education !== null ||
    affidavit.criminalCases.status !== "not_read";
  const cases = affidavit.criminalCases;

  return (
    <div className="mt-4 space-y-2 border-t border-neutral-100 pt-4 text-sm">
      <h3 className="font-medium text-neutral-900">{L.affidavit}</h3>
      {anyFigure && !affidavit.reviewed ? (
        <p className="text-xs text-neutral-500">{L.affidavitUnreviewed}</p>
      ) : null}
      <p>
        {L.assets}:{" "}
        {affidavit.assets ? (
          <>
            ₹
            <SourceLink source={affidavit.assets.source}>
              {formatNumber(affidavit.assets.rupees, locale)}
            </SourceLink>
            {pageNote(affidavit.assets.source)}
          </>
        ) : (
          notRead
        )}
      </p>
      <p>
        {L.liabilities}:{" "}
        {affidavit.liabilities ? (
          <>
            ₹
            <SourceLink source={affidavit.liabilities.source}>
              {formatNumber(affidavit.liabilities.rupees, locale)}
            </SourceLink>
            {pageNote(affidavit.liabilities.source)}
          </>
        ) : (
          notRead
        )}
      </p>
      <p>
        {L.education}:{" "}
        {affidavit.education ? (
          <>
            {affidavit.education.declared} (
            <SourceLink source={affidavit.education.source}>{L.source}</SourceLink>)
            {pageNote(affidavit.education.source)}
          </>
        ) : (
          notRead
        )}
      </p>
      {cases.status === "declared" ? (
        <>
          <p>{L.criminalCases}:</p>
          <ul className="list-disc space-y-1 pl-5">
            {cases.cases.map((c, i) => (
              <li key={i}>
                {c.description} (<SourceLink source={c.source}>{L.source}</SourceLink>)
                {pageNote(c.source)}
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p>
          {L.criminalCases}:{" "}
          {cases.status === "none_declared" ? (
            <>
              <SourceLink source={cases.source}>{L.noCasesDeclared}</SourceLink>
              {pageNote(cases.source)}
            </>
          ) : (
            notRead
          )}
        </p>
      )}
      <p>
        <SourceLink source={affidavit.document}>{L.affidavitPdf}</SourceLink>
      </p>
    </div>
  );
}
