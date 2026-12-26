import { labels, type Locale } from "@team-republic/client";
import type { SourceRef } from "@team-republic/contracts";
import { SourceLink } from "../lib/source-link.tsx";

export function Sources({
  sources,
  locale,
}: {
  sources: ReadonlyArray<SourceRef>;
  locale: Locale;
}) {
  const L = labels[locale];
  return (
    <p className="mt-8 text-sm text-neutral-600">
      {L.source}:{" "}
      {sources.map((source, index) => (
        <span key={source.sourceDocumentId}>
          {index === 0 ? null : ", "}
          <SourceLink
            source={source}
            className="inline-block py-3 text-neutral-800 underline decoration-neutral-400 underline-offset-2 hover:decoration-neutral-800"
          >
            {L.publishers[source.publisher] ?? source.publisher}, {source.title}
          </SourceLink>
        </span>
      ))}
    </p>
  );
}
