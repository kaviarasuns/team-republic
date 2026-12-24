import { labels, type Locale } from "@team-republic/client";

export function VacantTag({ locale }: { locale: Locale }) {
  return (
    <span className="shrink-0 rounded bg-amber-100 px-1.5 py-px text-[11px] font-semibold text-amber-900">
      {labels[locale].vacantTag}
    </span>
  );
}
