import { useAtomValue } from "@effect/atom-react";
import { assemblySeatMpAtom, formatDate, labels, type Locale } from "@team-republic/client";
import type {
  CandidateId,
  ConstituencyId,
  DeclaredTotals,
  MemberListCheck,
  ResultRow,
  SeatHolder,
} from "@team-republic/contracts";
import { Link } from "@tanstack/react-router";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useMemo } from "react";
import { displayName } from "../lib/names.ts";
import { SourceLink } from "../lib/source-link.tsx";
import { useRetry } from "../lib/use-retry.ts";
import { DeclaredAmount } from "./asset-comparison.tsx";
import { CandidateAvatar } from "./candidate-avatar.tsx";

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
  const retry = useRetry(atom);
  if (AsyncResult.isFailure(result)) {
    return (
      <p className="mt-4 text-sm text-neutral-600" role="status">
        {L.yourMp}: {L.loadFailed}{" "}
        <button
          type="button"
          onClick={retry}
          className={`cursor-pointer font-medium text-neutral-900 ${textLink}`}
        >
          {L.tryAgain}
        </button>
      </p>
    );
  }
  if (AsyncResult.isInitial(result)) return <div className="mt-4 h-28" />;
  const seat = result.value.seat;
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

export function MpAvatar({
  mp,
  size,
  locale,
}: {
  mp: SeatHolder;
  size: "sm" | "md";
  locale: Locale;
}) {
  if (mp.status !== "sitting") return null;
  return <CandidateAvatar name={mp.name} photo={mp.photo} locale={locale} size={size} />;
}

export function MpCard({
  mp,
  candidates,
  locale,
}: {
  mp: SeatHolder;
  candidates: ReadonlyArray<ResultRow>;
  locale: Locale;
}) {
  const L = labels[locale];
  const declared =
    mp.status === "sitting" && mp.candidateId !== null
      ? (candidates.find((row) => row.candidateId === mp.candidateId)?.declared ?? null)
      : null;
  return (
    <section
      aria-label={L.mp}
      className="mt-5 rounded-xl bg-white px-4 py-3.5 text-neutral-900 shadow-card"
    >
      <div className="flex items-center gap-4">
        <MpAvatar mp={mp} size="md" locale={locale} />
        <div className="min-w-0">
          <p className="text-xs text-neutral-600">{L.mp}</p>
          <p className="text-lg font-semibold break-words">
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
        </div>
      </div>
      {mp.status === "sitting" && mp.candidateId !== null && declared !== null ? (
        <MpDeclared
          declared={declared}
          year={mp.electedIn}
          candidateId={mp.candidateId}
          locale={locale}
        />
      ) : null}
    </section>
  );
}

function MpDeclared({
  declared,
  year,
  candidateId,
  locale,
}: {
  declared: DeclaredTotals;
  year: number | null;
  candidateId: CandidateId;
  locale: Locale;
}) {
  const L = labels[locale];
  const anyFigure = declared.assets !== null || declared.liabilities !== null;
  return (
    <div className="mt-3.5 border-t border-neutral-100 pt-3 text-sm">
      {year === null ? null : <p className="text-xs text-neutral-600">{L.mpDeclared(year)}</p>}
      <dl className="mt-1.5 grid gap-x-6 gap-y-2 sm:grid-cols-2">
        {(["assets", "liabilities"] as const).map((kind) => (
          <div key={kind} className="min-w-0">
            <dt className="text-xs text-neutral-600">{L[kind]}</dt>
            <dd className="font-medium">
              <DeclaredAmount money={declared[kind]} declared={declared} locale={locale} />
            </dd>
          </div>
        ))}
      </dl>
      {anyFigure && !declared.reviewed ? (
        <p className="mt-2 text-xs text-neutral-600">{L.affidavitUnreviewed}</p>
      ) : null}
      <p className="mt-2">
        <Link to="/candidates/$candidateId" params={{ candidateId }} className={textLink}>
          {L.mpFullAffidavit}
        </Link>
      </p>
    </div>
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
