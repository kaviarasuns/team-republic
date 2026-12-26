import { labels, type Locale } from "@team-republic/client";
import type { ReactNode } from "react";
import { useLocale } from "../lib/locale.tsx";
import { usePageTitle } from "../lib/page-title.ts";

const solidButton =
  "inline-flex min-h-11 items-center rounded-lg bg-neutral-900 px-4 py-2 font-medium text-white hover:bg-neutral-700";
const plainButton =
  "inline-flex min-h-11 items-center rounded-lg border border-neutral-300 bg-white px-4 py-2 font-medium text-neutral-900 hover:bg-neutral-100";

type Kind = "pageNotFound" | "pageCrashed";

function PageProblem({ kind, children }: { kind: Kind; children?: ReactNode }) {
  const { locale } = useLocale();
  const other: Locale = locale === "en" ? "ta" : "en";
  const L = labels[locale];
  usePageTitle(L[kind]);
  return (
    <div className="mx-auto max-w-xl px-4 py-10">
      <h1 className="text-2xl font-semibold text-neutral-900">{L[kind]}</h1>
      <p className="mt-2 text-neutral-700">{L[`${kind}Help`]}</p>
      <p lang={other} className="mt-4 text-sm text-neutral-600">
        {labels[other][kind]}. {labels[other][`${kind}Help`]}
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        {children}
        <a href="/" className={children === undefined ? solidButton : plainButton}>
          {L.findConstituency}
        </a>
      </div>
    </div>
  );
}

export const PageNotFound = () => <PageProblem kind="pageNotFound" />;

export const PageCrashed = () => {
  const { locale } = useLocale();
  return (
    <PageProblem kind="pageCrashed">
      <button type="button" onClick={() => window.location.reload()} className={solidButton}>
        {labels[locale].reloadPage}
      </button>
    </PageProblem>
  );
};
