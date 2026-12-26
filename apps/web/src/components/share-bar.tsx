import { formatPercent, type Locale } from "@team-republic/client";

export function ShareKey({ items }: { items: ReadonlyArray<readonly [string, string]> }) {
  return (
    <p aria-hidden className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-neutral-700">
      {items.map(([color, label]) => (
        <span key={color} className="inline-flex items-center gap-1.5">
          <span className={`size-2.5 rounded-[3px] ${color}`} />
          {label}
        </span>
      ))}
    </p>
  );
}

export function ShareBar({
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
          style={{ width: `${(percent / widest) * 100}%` }}
        />
      </span>
      <span className="w-14 text-right text-sm text-neutral-900 tabular-nums">
        {formatPercent(percent, locale)}
      </span>
    </span>
  );
}
