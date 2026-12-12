import { useAtomValue } from "@effect/atom-react";
import { constituencyResultAtom, formatNumber, labels, type Locale } from "@team-republic/client";
import type { ConstituencySummary, Election } from "@team-republic/contracts";
import { Link } from "@tanstack/react-router";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AsyncResultView } from "../lib/async-result-view.tsx";
import { displayName } from "../lib/names.ts";
import { ConstituencyHeading, ConstituencyResultBody } from "./constituency-result.tsx";

/** Matches the exit transition below (duration-200). */
const CLOSE_MS = 200;

const iconButton =
  "inline-grid size-9 place-items-center rounded-lg text-neutral-600 transition-[background-color,color,transform] duration-150 ease-out-strong hover:bg-neutral-100 hover:text-neutral-900 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-35";

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) || target.isContentEditable);

/**
 * One constituency's result in a panel over the directory. ↑/↓ (and the two
 * buttons) step through the seats in the order the directory shows them.
 * Escape, the close button and the backdrop close it.
 */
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
  /** Zero-based place of this seat in the directory order. */
  position: number;
  total: number;
  onStep: (delta: -1 | 1) => void;
  onClose: () => void;
  locale: Locale;
}) {
  const L = labels[locale];
  const titleId = useId();
  const panelRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const closing = useRef(false);
  const closeTimer = useRef<number | undefined>(undefined);
  const canPrev = position > 0;
  const canNext = position >= 0 && position < total - 1;

  const requestClose = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    setOpen(false);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    closeTimer.current = window.setTimeout(onClose, reduced ? 0 : CLOSE_MS);
  }, [onClose]);

  // A close still sliding out must not fire after the panel is gone (say,
  // "Open as a page" during the slide): it would navigate back over that page.
  useEffect(() => () => window.clearTimeout(closeTimer.current), []);

  // Enter from the closed position on the next frame, so the slide runs.
  useEffect(() => {
    const frame = requestAnimationFrame(() => setOpen(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  // Focus in, page scroll locked while open; both handed back on unmount.
  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeRef.current?.focus({ preventScroll: true });
    const root = document.documentElement;
    const scrollbar = window.innerWidth - root.clientWidth;
    const before = { overflow: root.style.overflow, padding: document.body.style.paddingRight };
    root.style.overflow = "hidden";
    if (scrollbar > 0) document.body.style.paddingRight = `${scrollbar}px`;
    return () => {
      root.style.overflow = before.overflow;
      document.body.style.paddingRight = before.padding;
      if (previous?.isConnected) previous.focus({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === "Escape") {
        event.preventDefault();
        requestClose();
        return;
      }
      if (event.key === "Tab") {
        const focusable = [
          ...(panelRef.current?.querySelectorAll<HTMLElement>("a[href], button:not(:disabled)") ??
            []),
        ];
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (first === undefined || last === undefined) return;
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
        return;
      }
      if (isTyping(event.target) || event.shiftKey) return;
      if (event.key === "ArrowDown" && canNext) {
        event.preventDefault();
        onStep(1);
      } else if (event.key === "ArrowUp" && canPrev) {
        event.preventDefault();
        onStep(-1);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [canNext, canPrev, onStep, requestClose]);

  // A new seat starts at the top of the panel. Stepping is frequent, so the
  // content swaps without animation. If the swap removed the focused element
  // (a candidate link), focus returns to the panel instead of the page behind.
  const bodyRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    bodyRef.current?.scrollTo({ top: 0 });
    const panel = panelRef.current;
    if (panel !== null && !panel.contains(document.activeElement)) {
      panel.focus({ preventScroll: true });
    }
  }, [constituency.id]);

  return createPortal(
    <div className="fixed inset-0 z-40">
      <div
        aria-hidden
        onClick={requestClose}
        className={`absolute inset-0 bg-neutral-950/30 transition-opacity ease-out motion-reduce:transition-none ${
          open ? "opacity-100 duration-200" : "opacity-0 duration-150"
        }`}
      />
      <aside
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`absolute inset-y-0 right-0 flex w-full max-w-[34rem] flex-col bg-neutral-50 shadow-panel outline-none transition-transform ease-drawer motion-reduce:transition-none ${
          open ? "translate-x-0 duration-300" : "translate-x-full duration-200"
        }`}
      >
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
      </aside>
    </div>,
    document.body,
  );
}

function SeatResult({
  constituency,
  locale,
}: {
  constituency: ConstituencySummary;
  locale: Locale;
}) {
  const resultAtom = useMemo(() => constituencyResultAtom(constituency.id), [constituency.id]);
  const result = useAtomValue(resultAtom);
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
