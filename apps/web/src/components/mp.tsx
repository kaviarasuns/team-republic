import { useAtomValue } from "@effect/atom-react";
import { assemblySeatMpAtom, formatDate, labels, type Locale } from "@team-republic/client";
import type { ConstituencyId, MemberListCheck, SeatHolder } from "@team-republic/contracts";
import { Link } from "@tanstack/react-router";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useMemo } from "react";
import { displayName } from "../lib/names.ts";
import { SourceLink } from "../lib/source-link.tsx";

const textLink = "underline decoration-neutral-300 underline-offset-2 hover:decoration-neutral-800";

export const mpName = (mp: SeatHolder, locale: Locale): string => {
  const L = labels[locale];
  switch (mp.status) {
    case "sitting":
      return displayName(mp.name, locale);
    case "vacant":
      return L.seatVacant;
    case "not_checked":
      return L.mpNotChecked;
  }
};

const mandate = (mp: SeatHolder, locale: Locale): string | null => {
  if (mp.status !== "sitting") return null;
  const L = labels[locale];
  if (mp.party === null) return L.independent;
  return mp.electedIn === null ? mp.party : L.electedIn(mp.electedIn, mp.party);
};

export function YourMp({
  constituencyId,
  locale,
}: {
  constituencyId: ConstituencyId;
  locale: Locale;
}) {
  const L = labels[locale];
  const atom = useMemo(() => assemblySeatMpAtom(constituencyId), [constituencyId]);
  const result = useAtomValue(atom);
  if (AsyncResult.isFailure(result)) {
    return (
      <p className="mt-4 text-sm text-neutral-600" role="status">
        {L.yourMp}: {L.loadFailed}
      </p>
    );
  }
  const seat = AsyncResult.isSuccess(result) ? result.value.seat : null;
  if (seat === null) return null;
  return (
    <p className="mt-4 rounded-xl bg-white px-3.5 py-3 text-sm text-neutral-700 shadow-card">
      <span className="text-xs text-neutral-600">{L.yourMp}</span>
      <span className="block font-semibold text-neutral-900">{mpName(seat.mp, locale)}</span>
      {mandate(seat.mp, locale) === null ? null : (
        <span className="block">{mandate(seat.mp, locale)}</span>
      )}
      <span className="block">
        {L.lokSabhaConstituency}:{" "}
        <Link
          to="/mps/$constituencyId"
          params={{ constituencyId: seat.constituency.id }}
          className={`font-medium text-neutral-900 ${textLink}`}
        >
          {displayName(seat.constituency.name, locale)}
        </Link>
      </span>
    </p>
  );
}

export function MpCard({ mp, locale }: { mp: SeatHolder; locale: Locale }) {
  const L = labels[locale];
  return (
    <section
      aria-label={L.mp}
      className="mt-5 rounded-xl bg-white px-4 py-3.5 text-neutral-900 shadow-card"
    >
      <p className="text-xs text-neutral-600">{L.mp}</p>
      <p className="text-lg font-semibold">
        {mp.status === "sitting" && mp.candidateId !== null ? (
          <Link
            to="/candidates/$candidateId"
            params={{ candidateId: mp.candidateId }}
            className={textLink}
          >
            {mpName(mp, locale)}
          </Link>
        ) : (
          mpName(mp, locale)
        )}
      </p>
      {mandate(mp, locale) === null ? null : (
        <p className="text-sm text-neutral-700">{mandate(mp, locale)}</p>
      )}
    </section>
  );
}

export function CheckedNote({ check, locale }: { check: MemberListCheck | null; locale: Locale }) {
  if (check === null) return null;
  return (
    <p className="mt-2 text-xs text-neutral-600">
      <SourceLink source={check.source} className={textLink}>
        {labels[locale].mpListChecked(formatDate(check.checkedAt, locale))}
      </SourceLink>
    </p>
  );
}
