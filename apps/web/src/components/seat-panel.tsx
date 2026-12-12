import { useAtomValue } from "@effect/atom-react";
import {
  constituencyResultAtom,
  displayName,
  formatNumber,
  labels,
  type Locale,
} from "@team-republic/client";
import type { ConstituencySummary, Election } from "@team-republic/contracts";
import { Link } from "@tanstack/react-router";
import { type KeyboardEvent, type SyntheticEvent, useEffect, useId, useRef } from "react";
import { AsyncResultView } from "../lib/async-result-view.tsx";
import { isTyping } from "../lib/keyboard.ts";
import { ConstituencyHeading, ConstituencyResultBody } from "./constituency-result.tsx";

const iconButton =
  "inline-grid size-9 place-items-center rounded-lg text-neutral-600 transition-[background-color,color,transform] duration-150 ease-out-strong hover:bg-neutral-100 hover:text-neutral-900 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-35";

export function SeatPanel({
  election,
  constituency,
  position,
  total,
  onStep,
  onClose,
  locale,
}: {
  election: Election;
  constituency: ConstituencySummary;
  position: number;
  total: number;
  onStep: (delta: -1 | 1) => void;
  onClose: () => void;
  locale: Locale;
}) {
  const L = labels[locale];
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const canPrev = position > 0;
  const canNext = position >= 0 && position < total - 1;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog === null) return;
    dialog.showModal();
    closeRef.current?.focus();
    return () => dialog.close();
  }, []);

  useEffect(() => {
    bodyRef.current?.scrollTo({ top: 0 });
    const dialog = dialogRef.current;
    if (dialog !== null && !dialog.contains(document.activeElement)) {
      dialog.focus({ preventScroll: true });
    }
  }, [constituency.id]);

  const requestClose = () => dialogRef.current?.close();

  const onClosed = (event: SyntheticEvent<HTMLDialogElement>) => {
    const dialog = event.currentTarget;
    const animations = dialog
      .getAnimations({ subtree: true })
      .map((animation) => animation.finished);
    void Promise.allSettled(animations).then(() => {
      if (dialog.isConnected && !dialog.open) onClose();
    });
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDialogElement>) => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    if (isTyping(event.target)) return;
    if (event.key === "ArrowDown" && canNext) {
      event.preventDefault();
      onStep(1);
    } else if (event.key === "ArrowUp" && canPrev) {
      event.preventDefault();
      onStep(-1);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      tabIndex={-1}
      aria-labelledby={titleId}
      className="seat-panel bg-neutral-50 text-neutral-900 shadow-panel outline-none"
      onClose={onClosed}
      onClick={(event) => {
        if (event.target === event.currentTarget) requestClose();
      }}
      onKeyDown={onKeyDown}
    >
      <div className="flex h-full flex-col">
        <div className="flex h-14 shrink-0 items-center gap-1 bg-white pr-3 pl-5 shadow-[0_1px_0_rgb(0_0_0/0.07)]">
          <p className="flex-1 text-sm text-neutral-500 tabular-nums" aria-live="polite">
            <span className="sr-only">{displayName(constituency.name, locale)}, </span>
            {position >= 0
              ? L.positionOf(formatNumber(position + 1, locale), formatNumber(total, locale))
              : null}
          </p>
          <button
            type="button"
            className={iconButton}
            onClick={() => onStep(-1)}
            disabled={!canPrev}
            aria-label={L.previousConstituency}
          >
            <Chevron up />
          </button>
          <button
            type="button"
            className={iconButton}
            onClick={() => onStep(1)}
            disabled={!canNext}
            aria-label={L.nextConstituency}
          >
            <Chevron />
          </button>
          <Link
            to="/constituencies/$constituencyId"
            params={{ constituencyId: constituency.id }}
            className={iconButton}
            aria-label={L.openAsPage}
            title={L.openAsPage}
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
              <path
                d="M9 3h4v4M13 3L7.5 8.5M11 9.5V13H3V5h3.5"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </Link>
          <button
            ref={closeRef}
            type="button"
            className={iconButton}
            onClick={requestClose}
            aria-label={L.close}
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
              <path
                d="M4 4l8 8M12 4l-8 8"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>
        <div ref={bodyRef} className="flex-1 overflow-y-auto overscroll-contain px-5 pt-5 pb-12">
          <ConstituencyHeading
            election={election}
            constituency={constituency}
            locale={locale}
            titleId={titleId}
            level={2}
          />
          <SeatResult key={constituency.id} constituency={constituency} locale={locale} />
          <p className="mt-6 hidden text-xs text-neutral-500 [@media(pointer:fine)]:block">
            {L.stepHint}
          </p>
        </div>
      </div>
    </dialog>
  );
}

function SeatResult({
  constituency,
  locale,
}: {
  constituency: ConstituencySummary;
  locale: Locale;
}) {
  const result = useAtomValue(constituencyResultAtom(constituency.id));
  return (
    <AsyncResultView
      result={result}
      locale={locale}
      onSuccess={(data) => <ConstituencyResultBody data={data} locale={locale} level={2} />}
    />
  );
}

function Chevron({ up = false }: { up?: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
      <path
        d={up ? "M4 10l4-4 4 4" : "M4 6l4 4 4-4"}
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
