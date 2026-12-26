import { useAtomValue } from "@effect/atom-react";
import { formatNumber, labels, type Locale } from "@team-republic/client";
import { Link } from "@tanstack/react-router";
import { useId, useState } from "react";
import { AsyncResultView } from "../lib/async-result-view.tsx";
import { assemblyBoundariesAtom } from "../lib/boundaries.ts";
import { type Place, seatLocator } from "../lib/locate.ts";
import { askForPlace, type LocationProblem } from "../lib/my-location.ts";
import { displayName } from "../lib/names.ts";
import { useRetry } from "../lib/use-retry.ts";
import { SaveMySeat } from "./save-my-seat.tsx";
import { LatestResults, SeatFacts } from "./seat-facts.tsx";

const VOTER_SEARCH = "https://electoralsearch.eci.gov.in/";

const textLink =
  "font-medium underline decoration-neutral-400 underline-offset-2 hover:decoration-neutral-800";

type Attempt =
  | { readonly status: "idle" | "asking" }
  | { readonly status: "failed"; readonly problem: LocationProblem }
  | { readonly status: "placed"; readonly place: Place };

export function FindSeat({ locale }: { locale: Locale }) {
  const L = labels[locale];
  const privacyId = useId();
  const [attempt, setAttempt] = useState<Attempt>({ status: "idle" });
  const start = () => {
    setAttempt({ status: "asking" });
    askForPlace(
      (place) => setAttempt({ status: "placed", place }),
      (problem) => setAttempt({ status: "failed", problem }),
    );
  };
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2.5">
        <div className="min-w-0 flex-[1_1_18rem]">
          <h2 className="font-semibold text-neutral-900">{L.findMySeat}</h2>
          <p id={privacyId} className="mt-0.5 text-xs text-neutral-600">
            {L.locationPrivacy}
          </p>
        </div>
        <button
          type="button"
          onClick={start}
          aria-describedby={privacyId}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-700 max-sm:w-full"
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
            <circle cx="8" cy="8" r="4.5" stroke="currentColor" strokeWidth="1.6" />
            <path
              d="M8 1v2.5M8 12.5V15M1 8h2.5M12.5 8H15"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </svg>
          {L.useMyLocation}
        </button>
      </div>
      <div aria-live="polite">
        {attempt.status === "asking" ? <Message text={L.locating} /> : null}
        {attempt.status === "failed" ? <Message text={L.locationProblem[attempt.problem]} /> : null}
        {attempt.status === "placed" ? <PlacedSeat place={attempt.place} locale={locale} /> : null}
      </div>
    </div>
  );
}

function PlacedSeat({ place, locale }: { place: Place; locale: Locale }) {
  const L = labels[locale];
  return (
    <AsyncResultView
      result={useAtomValue(assemblyBoundariesAtom)}
      retry={useRetry(assemblyBoundariesAtom)}
      locale={locale}
      onSuccess={(boundaries) => {
        const located = seatLocator(boundaries)(place);
        switch (located.kind) {
          case "outside":
            return <Message text={L.locationOutside} />;
          case "imprecise":
            return <Message text={L.locationImprecise} />;
          case "seats":
            return (
              <FoundSeats
                key={located.seats.join()}
                numbers={located.seats}
                nearEdge={located.nearEdge}
                locale={locale}
              />
            );
        }
      }}
    />
  );
}

function Message({ text }: { text: string }) {
  return <p className="mt-3 text-sm text-neutral-700">{text}</p>;
}

function FoundSeats({
  numbers,
  nearEdge,
  locale,
}: {
  numbers: ReadonlyArray<number>;
  nearEdge: boolean;
  locale: Locale;
}) {
  const L = labels[locale];
  const [only, ...others] = numbers;
  const [chosen, setChosen] = useState(others.length === 0 ? only : undefined);
  return (
    <div className="mt-4 border-t border-neutral-200 pt-3">
      <p className="text-sm text-neutral-700">
        {others.length === 0 ? L.youAreIn : L.pickYourSeat}
        {nearEdge ? <span className="mt-1 block">{L.nearStateEdge}</span> : null}
      </p>
      <LatestResults locale={locale}>
        {(results) => {
          const seat = chosen === undefined ? undefined : results.get(chosen);
          return (
            <>
              {others.length === 0 ? null : (
                <ul className="mt-2 flex flex-wrap gap-2">
                  {numbers.flatMap((number) => {
                    const constituency = results.get(number)?.outcome.constituency;
                    return constituency === undefined
                      ? []
                      : [
                          <li key={number}>
                            <button
                              type="button"
                              aria-pressed={number === chosen}
                              onClick={() => setChosen(number)}
                              className="min-h-11 rounded-lg border border-neutral-300 bg-white px-3.5 text-left text-sm font-medium hover:bg-neutral-100 aria-pressed:border-neutral-900 aria-pressed:bg-neutral-900 aria-pressed:text-white"
                            >
                              {formatNumber(number, locale)} ·{" "}
                              {displayName(constituency.name, locale)}
                            </button>
                          </li>,
                        ];
                  })}
                </ul>
              )}
              {seat === undefined ? null : (
                <div className="mt-3">
                  <SeatFacts seat={seat} locale={locale} />
                  <SaveMySeat
                    election={seat.election}
                    seat={seat.outcome.constituency.number}
                    locale={locale}
                  />
                  <p className="mt-3 text-sm text-neutral-700">
                    {L.notWhereYouVote}{" "}
                    <a
                      href={VOTER_SEARCH}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={textLink}
                    >
                      {L.checkVoterRoll}
                    </a>
                  </p>
                  <p className="mt-2 text-sm">
                    <Link
                      to="/map"
                      search={{ seat: seat.outcome.constituency.number }}
                      className={textLink}
                    >
                      {L.seeSeatOnMap}
                    </Link>
                  </p>
                </div>
              )}
            </>
          );
        }}
      </LatestResults>
    </div>
  );
}
