import { useAtomValue } from "@effect/atom-react";
import { formatNumber, labels, type Locale, mpsAtom } from "@team-republic/client";
import type { MpList, MpSeat } from "@team-republic/contracts";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { CheckedNote, MpAvatar, mpName } from "../../components/mp.tsx";
import { AsyncResultView } from "../../lib/async-result-view.tsx";
import { useLocale } from "../../lib/locale.tsx";
import { displayName } from "../../lib/names.ts";

export const Route = createFileRoute("/mps/")({
  component: MpsPage,
});

const searchText = ({ constituency, mp }: MpSeat): string =>
  [
    constituency.name.en,
    constituency.name.ta,
    ...(mp.status === "sitting" ? [mp.name.en, mp.name.ta, mp.party] : []),
  ]
    .filter((text) => text !== null)
    .join(" ")
    .toLowerCase();

function MpsPage() {
  const { locale } = useLocale();
  const L = labels[locale];
  const result = useAtomValue(mpsAtom);
  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">{L.mps}</h1>
      <p className="mt-1 text-sm text-neutral-600">{L.mpsIntro}</p>
      <AsyncResultView
        result={result}
        locale={locale}
        onSuccess={(data) => <MpDirectory data={data} locale={locale} />}
      />
    </div>
  );
}

function MpDirectory({ data, locale }: { data: MpList; locale: Locale }) {
  const L = labels[locale];
  const [query, setQuery] = useState("");
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = data.seats.filter((seat) => {
    const text = searchText(seat);
    return words.every((word) => text.includes(word));
  });
  return (
    <>
      <CheckedNote check={data.check} locale={locale} />
      <input
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder={L.searchMps}
        aria-label={L.searchMps}
        autoComplete="off"
        spellCheck={false}
        className="mt-4 h-10 w-full rounded-xl bg-white px-3.5 text-base shadow-card outline-none placeholder:text-neutral-500 focus-visible:shadow-[0_0_0_1px_rgb(0_0_0/0.5),0_0_0_4px_rgb(0_0_0/0.06)] sm:text-sm"
      />
      {shown.length === 0 ? (
        <p className="py-8 text-center text-neutral-600" role="status">
          {L.noMpMatches}
        </p>
      ) : (
        <ul className="mt-4 overflow-hidden rounded-xl bg-white shadow-card">
          {shown.map((seat) => (
            <li key={seat.constituency.id} className="[&+&]:shadow-[0_-1px_0_rgba(0,0,0,0.07)]">
              <Link
                to="/mps/$constituencyId"
                params={{ constituencyId: seat.constituency.id }}
                className="grid grid-cols-[1.5rem_2rem_minmax(0,1fr)_auto] items-baseline gap-3 px-3.5 py-2.5 hover:bg-neutral-50"
              >
                <span className="text-right text-xs text-neutral-500 tabular-nums">
                  {formatNumber(seat.constituency.number, locale)}
                </span>
                <span className="self-center">
                  <MpAvatar mp={seat.mp} size="sm" locale={locale} />
                </span>
                <span className="min-w-0">
                  <span className="block font-medium break-words text-neutral-900">
                    {displayName(seat.constituency.name, locale)}
                  </span>
                  <span className="block text-sm break-words text-neutral-700">
                    {mpName(seat.mp, locale)}
                  </span>
                </span>
                {seat.mp.status === "sitting" ? (
                  <span className="text-sm font-medium text-neutral-800">
                    {seat.mp.party ?? L.independentShort}
                  </span>
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
