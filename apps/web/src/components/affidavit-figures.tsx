import { labels, type Locale } from "@team-republic/client";
import type { Affidavit, CriminalCases, SourceRef } from "@team-republic/contracts";
import { SourceLink } from "../lib/source-link.tsx";

type Education = NonNullable<Extract<Affidavit, { status: "available" }>["education"]>;
type DeclaredCases = Extract<CriminalCases, { status: "declared" }>["cases"];

export function PageNote({ source, locale }: { source: SourceRef; locale: Locale }) {
  return source.page === null ? null : (
    <span className="text-neutral-500"> ({labels[locale].page(source.page)})</span>
  );
}

export function DeclaredEducation({ education, locale }: { education: Education; locale: Locale }) {
  return (
    <>
      {education.declared} (
      <SourceLink source={education.source}>{labels[locale].source}</SourceLink>)
      <PageNote source={education.source} locale={locale} />
    </>
  );
}

export function CaseList({ cases, locale }: { cases: DeclaredCases; locale: Locale }) {
  const L = labels[locale];
  return (
    <ul className="list-disc space-y-1 pl-5">
      {cases.map((c, i) => (
        <li key={i}>
          {L.caseStatus[c.status]}: {c.description} (
          <SourceLink source={c.source}>{L.source}</SourceLink>)
          <PageNote source={c.source} locale={locale} />
        </li>
      ))}
    </ul>
  );
}

export function NoCasesDeclared({ source, locale }: { source: SourceRef; locale: Locale }) {
  return (
    <>
      <SourceLink source={source}>{labels[locale].noCasesDeclared}</SourceLink>
      <PageNote source={source} locale={locale} />
    </>
  );
}
