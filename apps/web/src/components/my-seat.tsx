import { formatNumber, labels, type Locale } from "@team-republic/client";
import { useEffect, useId, useRef, useState } from "react";
import { forgetMySeat, useMySeat } from "../lib/my-seat.ts";
import { FindSeat } from "./find-seat.tsx";
import { LatestResults, SeatFacts } from "./seat-facts.tsx";

const action =
  "-my-1 min-h-11 cursor-pointer px-2 text-sm font-medium text-neutral-700 underline decoration-neutral-300 underline-offset-2 hover:text-neutral-900 hover:decoration-neutral-800";

export function MySeat({ locale }: { locale: Locale }) {
  const L = labels[locale];
  const seat = useMySeat();
  const [changing, setChanging] = useState<number | null>(null);
  const isChanging = seat !== null && changing === seat;
  const titleId = useId();
  const section = useRef<HTMLElement>(null);
  const previous = useRef(seat);
  useEffect(() => {
    if (previous.current === seat) return;
    previous.current = seat;
    if (document.activeElement === document.body) section.current?.focus({ preventScroll: true });
  }, [seat]);

  return (
    <section
      ref={section}
      tabIndex={-1}
      aria-labelledby={seat === null ? undefined : titleId}
      aria-label={seat === null ? L.findMySeat : undefined}
      className="mb-6 rounded-xl bg-white px-4 py-3.5 shadow-card"
    >
      {seat === null ? (
        <FindSeat locale={locale} />
      ) : (
        <>
          <div className="flex items-center justify-between gap-2">
            <h2 id={titleId} className="text-sm text-neutral-600">
              {L.mySeat}
            </h2>
            <div className="-mr-2 flex">
              <button
                type="button"
                aria-expanded={isChanging}
                onClick={() => setChanging(isChanging ? null : seat)}
                className={action}
              >
                {L.changeMySeat}
              </button>
              <button type="button" onClick={forgetMySeat} className={action}>
                {L.forgetMySeat}
              </button>
            </div>
          </div>
          <LatestResults locale={locale}>
            {(results) => {
              const result = results.get(seat);
              return result === undefined ? (
                <p className="text-sm text-neutral-700">
                  {L.mySeatMissing(formatNumber(seat, locale))}
                </p>
              ) : (
                <SeatFacts seat={result} locale={locale} />
              );
            }}
          </LatestResults>
          {isChanging ? (
            <div className="mt-4 border-t border-neutral-200 pt-4">
              <p className="mb-3 text-sm text-neutral-700">{L.howToChangeMySeat}</p>
              <FindSeat locale={locale} />
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}
