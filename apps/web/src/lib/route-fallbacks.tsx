import { Link } from "@tanstack/react-router";
import { LoadFailed } from "./async-result-view.tsx";
import { useLabels, useLocale } from "./locale.tsx";
import { usePageTitle } from "./page-title.ts";

export function PageNotFound() {
  const L = useLabels();
  usePageTitle(L.pageNotFound);
  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">{L.pageNotFound}</h1>
      <p className="mt-4">
        <Link to="/" className="text-sm text-neutral-600 underline hover:text-neutral-900">
          ← {L.constituencies}
        </Link>
      </p>
    </div>
  );
}

export function PageFailed() {
  const { locale } = useLocale();
  return <LoadFailed retry={() => window.location.reload()} locale={locale} />;
}
