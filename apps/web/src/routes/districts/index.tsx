import { useAtomValue } from "@effect/atom-react";
import { districtsAtom, formatNumber, labels, type Locale } from "@team-republic/client";
import type { District } from "@team-republic/contracts";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Sources } from "../../components/sources.tsx";
import { AsyncResultView } from "../../lib/async-result-view.tsx";
import { findDistricts, type FoundDistrict, inNameOrder } from "../../lib/districts.ts";
import { useLocale } from "../../lib/locale.tsx";
import { displayName } from "../../lib/names.ts";
import { usePageTitle } from "../../lib/page-title.ts";
import { useRetry } from "../../lib/use-retry.ts";

export const Route = createFileRoute("/districts/")({
  loader: ({ context }) => context.startLoading(districtsAtom),
  component: DistrictsPage,
});

function DistrictsPage() {
  const { locale } = useLocale();
  const L = labels[locale];
  usePageTitle(L.districts);
  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">{L.districts}</h1>
      <p className="mt-2 max-w-2xl text-neutral-700">{L.districtsIntro}</p>
      <AsyncResultView
        result={useAtomValue(districtsAtom)}
        retry={useRetry(districtsAtom)}
        locale={locale}
        onSuccess={({ districts, sources }) =>
          districts.length === 0 ? (
            <p className="py-8 text-center text-neutral-600" role="status">
              {L.dataUnavailable}
            </p>
          ) : (
            <>
              <Districts districts={districts} locale={locale} />
              <Sources sources={sources} locale={locale} />
            </>
          )
        }
      />
    </div>
  );
}

function Districts({ districts, locale }: { districts: ReadonlyArray<District>; locale: Locale }) {
  const L = labels[locale];
  const [typed, setTyped] = useState("");
  const query = typed.trim();
  const found = useMemo(
    () => findDistricts(inNameOrder(districts, locale), query),
    [districts, locale, query],
  );
  return (
    <>
      <input
        type="search"
        value={typed}
        onChange={(event) => setTyped(event.target.value)}
        placeholder={L.searchDistricts}
        aria-label={L.searchDistricts}
        autoComplete="off"
        spellCheck={false}
        className="mt-4 h-11 w-full max-w-2xl rounded-xl bg-white px-3.5 text-base shadow-card outline-none placeholder:text-neutral-500 focus-visible:shadow-[0_0_0_1px_rgb(0_0_0/0.5),0_0_0_4px_rgb(0_0_0/0.06)]"
      />
      <p role="status" className="mt-3 text-sm text-neutral-600 empty:hidden">
        {query === ""
          ? null
          : found.length === 0
            ? L.noDistrictMatches
            : L.districtsFound(formatNumber(found.length, locale), found.length)}
      </p>
      <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {found.map((row) => (
          <li key={row.district.slug}>
            <DistrictCard found={row} locale={locale} />
          </li>
        ))}
      </ul>
    </>
  );
}

function DistrictCard({
  found: { district, seats },
  locale,
}: {
  found: FoundDistrict;
  locale: Locale;
}) {
  const L = labels[locale];
  const other = locale === "ta" ? "en" : "ta";
  return (
    <Link
      to="/districts/$district"
      params={{ district: district.slug }}
      className="flex h-full min-h-16 items-center justify-between gap-3 rounded-xl bg-white px-3.5 py-2.5 shadow-card hover:shadow-[0_0_0_1px_rgb(0_0_0/0.2)]"
    >
      <span className="min-w-0">
        <span className="block font-semibold wrap-anywhere text-neutral-900">
          {displayName(district.name, locale)}
        </span>
        <span lang={other} className="block text-sm wrap-anywhere text-neutral-600">
          {district.name[other]}
        </span>
        {seats.length === 0 ? null : (
          <span className="mt-0.5 block text-sm wrap-anywhere text-neutral-800">
            {seats.map(({ name }) => displayName(name, locale)).join(", ")}
          </span>
        )}
      </span>
      <span className="shrink-0 text-sm text-neutral-700 tabular-nums">
        {L.seatCount(formatNumber(district.seats.length, locale), district.seats.length)}
      </span>
    </Link>
  );
}
