import { useAtomValue } from "@effect/atom-react";
import { formatNumber, labels, photoCreditsAtom } from "@team-republic/client";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AsyncResultView } from "../lib/async-result-view.tsx";
import { useLocale } from "../lib/locale.tsx";
import { displayName } from "../lib/names.ts";
import { usePageTitle } from "../lib/page-title.ts";
import { useRetry } from "../lib/use-retry.ts";

export const Route = createFileRoute("/photos")({
  loader: ({ context }) => context.startLoading(photoCreditsAtom),
  component: PhotosPage,
});

function PhotosPage() {
  const { locale } = useLocale();
  const L = labels[locale];
  const credits = useAtomValue(photoCreditsAtom);
  const retry = useRetry(photoCreditsAtom);
  usePageTitle(L.photosTitle);
  const linkClass =
    "underline decoration-neutral-400 underline-offset-2 hover:text-neutral-900 hover:decoration-neutral-800";

  return (
    <div className="space-y-6 text-sm text-neutral-800">
      <h1 className="text-2xl font-semibold text-neutral-900">{L.photosTitle}</h1>
      <p>{L.photosIntro}</p>
      <p>{L.photoSources}</p>
      <section id="send" className="scroll-mt-28 space-y-2 sm:scroll-mt-20">
        <h2 className="text-lg font-semibold text-neutral-900">{L.sendPhoto}</h2>
        <p>{L.sendPhotoHelp}</p>
      </section>
      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-neutral-900">{L.reportPhoto}</h2>
        <p>{L.reportHelp}</p>
      </section>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-neutral-900">{L.photoCredits}</h2>
        <AsyncResultView
          result={credits}
          retry={retry}
          locale={locale}
          onSuccess={(data) => (
            <>
              <p>
                {data.eciPhotoCount > 0
                  ? L.eciPhotoCredit(formatNumber(data.eciPhotoCount, locale))
                  : L.photoLicenceRule}
              </p>
              {data.credits.length === 0 && data.eciPhotoCount === 0 ? (
                <p className="text-neutral-600">{L.noCredits}</p>
              ) : null}
              {data.credits.length > 0 ? (
                <ul className="divide-y divide-neutral-100 rounded-lg border border-neutral-200 bg-white">
                  {data.credits.map((credit) => (
                    <li key={credit.photoId} className="px-4 py-2">
                      <Link
                        to="/candidates/$candidateId"
                        params={{ candidateId: credit.candidateId }}
                        className={`font-medium text-neutral-900 ${linkClass}`}
                      >
                        {displayName(credit.candidateName, locale)}
                      </Link>{" "}
                      <span className="text-neutral-600">({credit.electionYear})</span>
                      {" · "}
                      <a
                        href={credit.sourcePageUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={linkClass}
                      >
                        {credit.credit}
                      </a>
                      {credit.licence.url ? (
                        <>
                          {" · "}
                          <a
                            href={credit.licence.url}
                            target="_blank"
                            rel="noopener noreferrer license"
                            className={linkClass}
                          >
                            {L.licence}
                          </a>
                        </>
                      ) : null}
                    </li>
                  ))}
                </ul>
              ) : null}
            </>
          )}
        />
      </section>
    </div>
  );
}
