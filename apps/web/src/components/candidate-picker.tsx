import { formatNumber, labels, type Locale, partyText } from "@team-republic/client";
import type { CandidateId, ResultRow } from "@team-republic/contracts";
import { useRef, useState } from "react";
import { MAX_COMPARED, MIN_COMPARED } from "../lib/compare.ts";
import { matchesPerson } from "../lib/leaderboard.ts";
import { displayName } from "../lib/names.ts";
import { strongButton } from "./share-result.tsx";

const LONG_LIST = 12;

export function CandidatePicker({
  candidates,
  chosen,
  missing,
  onChoose,
  locale,
}: {
  candidates: ReadonlyArray<ResultRow>;
  chosen: ReadonlyArray<ResultRow>;
  missing: number;
  onChoose: (ids: ReadonlyArray<CandidateId>) => void;
  locale: Locale;
}) {
  const L = labels[locale];
  const [open, setOpen] = useState(chosen.length < MIN_COMPARED);
  const [typed, setTyped] = useState("");
  const summaryRef = useRef<HTMLElement>(null);
  const query = typed.trim().toLowerCase();
  const ids = chosen.map(({ candidateId }) => candidateId);
  const isFull = ids.length === MAX_COMPARED;
  const hint = L.chooseHint(formatNumber(MIN_COMPARED, locale), formatNumber(MAX_COMPARED, locale));

  return (
    <>
      {missing > 0 ? (
        <p role="status" className="mt-4 text-sm text-neutral-900">
          {L.chosenMissing(formatNumber(missing, locale), missing)}
        </p>
      ) : null}
      <details
        open={open}
        onToggle={(event) => setOpen(event.currentTarget.open)}
        className="group mt-4 overflow-clip rounded-xl bg-white shadow-card"
      >
        <summary
          ref={summaryRef}
          className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-3.5 text-sm font-medium text-neutral-900 focus-visible:-outline-offset-2 [&::-webkit-details-marker]:hidden"
        >
          <span
            aria-hidden
            className="text-neutral-500 transition-transform group-open:rotate-90 motion-reduce:transition-none"
          >
            ›
          </span>
          {L.chooseCandidates}
        </summary>
        <fieldset className="border-t border-neutral-200">
          <legend className="sr-only">{hint}</legend>
          {candidates.length > LONG_LIST ? (
            <input
              type="search"
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
              placeholder={L.searchCandidates}
              aria-label={L.searchCandidates}
              autoComplete="off"
              spellCheck={false}
              className="block h-11 w-full border-b border-neutral-200 px-3.5 text-base placeholder:text-neutral-500 focus-visible:-outline-offset-2 sm:text-sm"
            />
          ) : null}
          <ul>
            {candidates
              .filter(({ name, party }) => matchesPerson(name, party, query, locale))
              .map(({ candidateId, name, party }) => {
                const isChosen = ids.includes(candidateId);
                return (
                  <li key={candidateId} className="[&+&]:shadow-[0_-1px_0_rgba(0,0,0,0.07)]">
                    <label className="flex min-h-11 cursor-pointer items-center gap-3 px-3.5 py-2 text-sm has-disabled:cursor-default">
                      <input
                        type="checkbox"
                        checked={isChosen}
                        disabled={isFull && !isChosen}
                        onChange={() =>
                          onChoose(
                            isChosen
                              ? ids.filter((id) => id !== candidateId)
                              : [...ids, candidateId],
                          )
                        }
                        className="size-5 shrink-0 accent-neutral-900"
                      />
                      <span className="min-w-0 break-words">
                        <span className="font-medium text-neutral-900">
                          {displayName(name, locale)}
                        </span>
                        <span className="block text-xs text-neutral-600">
                          {party === null ? L.independent : partyText(party, locale)}
                        </span>
                      </span>
                    </label>
                  </li>
                );
              })}
          </ul>
        </fieldset>
        <div className="sticky bottom-0 flex flex-wrap items-center justify-between gap-2 border-t border-neutral-200 bg-white px-3.5 py-2 text-sm text-neutral-700">
          <p role="status">
            {L.chosenOf(formatNumber(ids.length, locale), formatNumber(MAX_COMPARED, locale))}{" "}
            {isFull ? L.untickOne : ids.length < MIN_COMPARED ? hint : null}
          </p>
          {ids.length < MIN_COMPARED ? null : (
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                summaryRef.current?.focus();
              }}
              className={`min-h-11 ${strongButton}`}
            >
              {L.showComparison}
            </button>
          )}
        </div>
      </details>
    </>
  );
}
