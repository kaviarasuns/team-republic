import { labels, type Locale, localizedName } from "@team-republic/client";
import { Link } from "@tanstack/react-router";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { BOUNDARIES_SOURCE } from "../lib/boundaries.ts";
import { displayName } from "../lib/names.ts";
import {
  type Clue,
  clueFor,
  filledSquares,
  HINT_AFTER,
  isOver,
  MAX_GUESSES,
  type PuzzleBook,
  type PuzzleSeat,
  seatsByName,
  SQUARES,
} from "../lib/puzzle.ts";
import {
  type Direction,
  fitFrame,
  type Point,
  scaleBarKm,
  seatPath,
  spreadApart,
} from "../lib/puzzle-geometry.ts";
import { SeatCombobox } from "./seat-combobox.tsx";

export interface JudgedGuess {
  readonly seat: PuzzleSeat;
  readonly clue: Clue;
}

export const judgeGuesses = (
  book: PuzzleBook,
  guesses: ReadonlyArray<number>,
  answer: PuzzleSeat,
): ReadonlyArray<JudgedGuess> =>
  guesses.flatMap((number) => {
    const seat = book.seats.get(number);
    return seat === undefined ? [] : [{ seat, clue: clueFor(seat, answer, book.longestKm) }];
  });

const clueText = (clue: Clue, locale: Locale): string => {
  const L = labels[locale].play;
  return clue.found ? L.thisIsIt : L.answerIs[clue.direction](String(clue.km));
};

export function PuzzleBoard({
  book,
  answer,
  guesses,
  onGuess,
  actions,
  locale,
}: {
  book: PuzzleBook;
  answer: PuzzleSeat;
  guesses: ReadonlyArray<number>;
  onGuess: (seat: number) => void;
  actions: ReactNode;
  locale: Locale;
}) {
  const L = labels[locale];
  const [playing, setPlaying] = useState(false);
  const seats = useMemo(() => seatsByName(book, locale), [book, locale]);
  const judged = useMemo(() => judgeGuesses(book, guesses, answer), [book, guesses, answer]);
  const over = isOver(guesses, answer.constituency.number);
  const found = guesses.includes(answer.constituency.number);
  const left = MAX_GUESSES - guesses.length;
  const last = judged.at(-1);
  const { district } = answer.constituency;
  const hint =
    !over && guesses.length >= HINT_AFTER && district !== null
      ? localizedName(district, locale)
      : null;

  return (
    <div className="grid items-start gap-x-8 gap-y-6 md:grid-cols-[minmax(0,1fr)_16rem]">
      <div className="min-w-0 space-y-4">
        <Outline
          seat={answer}
          over={over}
          reveal={playing && over}
          celebrate={playing && found}
          locale={locale}
        />
        {hint !== null ? (
          <p className="rounded-xl bg-white px-3.5 py-3 text-sm shadow-card motion-safe:animate-rise">
            {L.play.hint} <strong className="font-semibold">{hint}</strong>
          </p>
        ) : null}
        {over ? (
          <Finish
            answer={answer}
            guessCount={found ? guesses.length : null}
            takeFocus={playing}
            locale={locale}
          >
            {actions}
          </Finish>
        ) : (
          <SeatCombobox
            seats={seats}
            guessed={guesses}
            onGuess={(seat) => {
              setPlaying(true);
              onGuess(seat);
            }}
            locale={locale}
          />
        )}
        {judged.length === 0 ? (
          <ol className="list-decimal space-y-1.5 pl-5 text-sm text-neutral-700 marker:text-neutral-500">
            {L.play.rules.map((rule) => (
              <li key={rule}>{rule}</li>
            ))}
          </ol>
        ) : (
          <section>
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-sm font-semibold text-neutral-700">{L.play.yourGuesses}</h2>
              {over ? null : (
                <p className="text-sm text-neutral-600 tabular-nums">{L.play.guessesLeft(left)}</p>
              )}
            </div>
            <ol className="mt-2 overflow-hidden rounded-xl bg-white shadow-card">
              {judged.map((guess, index) => (
                <GuessRow
                  key={guess.seat.constituency.number}
                  guess={guess}
                  number={index + 1}
                  locale={locale}
                />
              ))}
            </ol>
          </section>
        )}
        <p role="status" className="sr-only">
          {playing && !over && last !== undefined
            ? `${displayName(last.seat.constituency.name, locale)}: ${clueText(last.clue, locale)}. ${L.play.closeness(last.clue.percent)}. ${L.play.guessesLeft(left)}.${hint === null ? "" : ` ${L.play.hint} ${hint}.`}`
            : ""}
        </p>
      </div>
      <GuessMap book={book} judged={judged} answer={over ? answer : null} locale={locale} />
    </div>
  );
}

const OUTLINE_FRAME = { width: 400, height: 260, padding: 18 } as const;
const OUTLINE_HEIGHT = 292;
const BURST = Array.from({ length: 18 }, (_, index) => index * 20);

function Outline({
  seat,
  over,
  reveal,
  celebrate,
  locale,
}: {
  seat: PuzzleSeat;
  over: boolean;
  reveal: boolean;
  celebrate: boolean;
  locale: Locale;
}) {
  const L = labels[locale].play;
  const projection = useMemo(() => fitFrame([seat.feature], OUTLINE_FRAME), [seat]);
  const barKm = scaleBarKm(projection.unitsPerKm, 110);
  const cardRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!reveal) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    cardRef.current?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "nearest" });
  }, [reveal]);
  return (
    <div
      ref={cardRef}
      className="relative scroll-mt-28 overflow-hidden rounded-2xl bg-white shadow-card"
    >
      <svg
        viewBox={`0 0 ${OUTLINE_FRAME.width} ${OUTLINE_HEIGHT}`}
        role="img"
        aria-label={L.outline(
          String(Math.round(projection.widthKm)),
          String(Math.round(projection.heightKm)),
        )}
        className="block h-auto w-full"
      >
        <defs>
          <pattern id="puzzle-dots" width="20" height="20" patternUnits="userSpaceOnUse">
            <circle cx="10" cy="10" r="1" className="fill-neutral-200" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#puzzle-dots)" />
        <path
          d={seatPath(seat.feature, projection)}
          pathLength={1}
          strokeWidth="2.5"
          strokeLinejoin="round"
          className={`stroke-[#184f95] transition-[fill] duration-700 ease-out-strong motion-safe:animate-draw motion-reduce:transition-none ${
            over ? "fill-[#184f95]" : "fill-[#cfe1f8]"
          }`}
        />
        {celebrate ? (
          <g transform={`translate(${OUTLINE_FRAME.width / 2} ${OUTLINE_FRAME.height / 2})`}>
            {BURST.map((angle, index) => (
              <g key={angle} transform={`rotate(${angle})`}>
                <circle
                  r={index % 2 === 0 ? 6 : 3.5}
                  className="fill-[#5598e7] opacity-0 [animation-delay:250ms] motion-safe:animate-burst"
                />
              </g>
            ))}
          </g>
        ) : null}
      </svg>
      <div
        aria-hidden
        className="absolute bottom-2 left-3.5 text-xs text-neutral-600 tabular-nums"
        style={{ width: `${(100 * barKm * projection.unitsPerKm) / OUTLINE_FRAME.width}%` }}
      >
        <span className="whitespace-nowrap">{L.km(String(barKm))}</span>
        <span className="block h-1.5 border-x border-b border-neutral-500" />
      </div>
    </div>
  );
}

function Finish({
  answer,
  guessCount,
  takeFocus,
  children,
  locale,
}: {
  answer: PuzzleSeat;
  guessCount: number | null;
  takeFocus: boolean;
  children: ReactNode;
  locale: Locale;
}) {
  const L = labels[locale];
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (takeFocus) headingRef.current?.focus({ preventScroll: true });
  }, [takeFocus]);
  const { id, name, district } = answer.constituency;
  const other = locale === "ta" ? "en" : "ta";
  return (
    <section className="rounded-2xl bg-white p-4 shadow-card motion-safe:animate-rise sm:p-5">
      <h2 ref={headingRef} tabIndex={-1} className="outline-none">
        <span className="block text-sm text-neutral-700">
          {guessCount === null ? L.play.notFound : L.play.foundIn(guessCount)}
        </span>
        <span className="mt-0.5 block text-2xl font-semibold tracking-tight wrap-anywhere">
          {displayName(name, locale)}
        </span>
      </h2>
      <p className="text-sm text-neutral-600">
        {name[other] === null ? null : <span lang={other}>{name[other]} · </span>}
        {district === null ? null : localizedName(district, locale)}
      </p>
      <Link
        to="/constituencies/$constituencyId"
        params={{ constituencyId: id }}
        className="mt-3 flex min-h-11 items-center justify-between gap-3 rounded-xl bg-neutral-100 px-3.5 text-sm font-medium hover:bg-neutral-200"
      >
        {L.play.seePage}
        <span aria-hidden>→</span>
      </Link>
      {children}
    </section>
  );
}

const TURN: { readonly [key in Direction]: string } = {
  n: "0deg",
  ne: "45deg",
  e: "90deg",
  se: "135deg",
  s: "180deg",
  sw: "225deg",
  w: "270deg",
  nw: "315deg",
};

function GuessRow({
  guess: { seat, clue },
  number,
  locale,
}: {
  guess: JudgedGuess;
  number: number;
  locale: Locale;
}) {
  const L = labels[locale].play;
  const filled = filledSquares(clue.percent);
  return (
    <li className="flex items-center gap-3 px-3.5 py-3 motion-safe:animate-rise [&+&]:shadow-[0_-1px_0_rgba(0,0,0,0.07)]">
      <span
        aria-hidden
        className="grid size-6 shrink-0 place-items-center rounded-full bg-neutral-900 text-xs font-semibold text-white"
      >
        {number}
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-medium wrap-anywhere">{displayName(seat.constituency.name, locale)}</p>
        <p className="text-sm text-neutral-700">{clueText(clue, locale)}</p>
        <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-neutral-600 tabular-nums">
          <span aria-hidden className="flex gap-0.5">
            {Array.from({ length: SQUARES }, (_, index) => (
              <span
                key={index}
                className={`size-3 rounded-[3px] motion-safe:animate-pop ${index < filled ? "bg-[#2a78d6]" : "bg-neutral-200"}`}
                style={{ animationDelay: `${120 + index * 70}ms` }}
              />
            ))}
          </span>
          {clue.found ? null : L.closeness(clue.percent)}
        </p>
      </div>
      <span
        aria-hidden
        className={`grid size-11 shrink-0 place-items-center rounded-full ${clue.found ? "bg-[#184f95] text-white" : "bg-neutral-100"}`}
      >
        {clue.found ? (
          <svg width="20" height="20" viewBox="0 0 20 20" className="motion-safe:animate-pop">
            <path
              d="M4 10.5l4 4 8-9"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        ) : (
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            style={{ rotate: TURN[clue.direction] }}
            className="motion-safe:animate-needle"
          >
            <path
              d="M12 20.5V4M5.5 10.5L12 4l6.5 6.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        )}
      </span>
    </li>
  );
}

const MAP_FRAME = { width: 290, height: 350, padding: 14 } as const;
const MARK_DISTANCE = 19;
const STAR = "M0-6.2L1.8-1.9 6.2-1.7 2.8 1.2 3.9 5.5 0 3.1-3.9 5.5-2.8 1.2-6.2-1.7-1.8-1.9Z";

function GuessMap({
  book,
  judged,
  answer,
  locale,
}: {
  book: PuzzleBook;
  judged: ReadonlyArray<JudgedGuess>;
  answer: PuzzleSeat | null;
  locale: Locale;
}) {
  const L = labels[locale];
  const { projection, state } = useMemo(() => {
    const features = [...book.seats.values()].map((seat) => seat.feature);
    const fitted = fitFrame(features, MAP_FRAME);
    return {
      projection: fitted,
      state: features.map((feature) => seatPath(feature, fitted)).join(""),
    };
  }, [book]);

  const marks = [
    ...judged.flatMap(({ seat, clue }, index) =>
      clue.found ? [] : [{ seat, text: String(index + 1) }],
    ),
    ...(answer === null ? [] : [{ seat: answer, text: null }]),
  ];
  const spots = marks.map(({ seat }): Point => projection.project(seat.centre));
  const places = spreadApart(
    spots.map(([x, y]): Point => [x + (x < MAP_FRAME.width / 2 ? -1 : 1) * MARK_DISTANCE, y]),
    20,
    MAP_FRAME,
  );
  const summary = marks
    .map(
      ({ seat, text }) =>
        `${text ?? L.play.answer}: ${displayName(seat.constituency.name, locale)}`,
    )
    .join(", ");

  return (
    <section>
      <h2 className="text-sm font-semibold text-neutral-700">{L.play.mapTitle}</h2>
      <svg
        viewBox={`0 0 ${MAP_FRAME.width} ${MAP_FRAME.height}`}
        role="img"
        aria-label={summary === "" ? L.play.mapEmpty : summary}
        className="mx-auto mt-2 block h-auto w-full max-w-72"
      >
        <path d={state} strokeWidth="0.6" className="fill-neutral-300 stroke-neutral-50" />
        {marks.map(({ seat, text }) => (
          <path
            key={seat.constituency.number}
            d={seatPath(seat.feature, projection)}
            className={text === null ? "fill-[#184f95]" : "fill-[#5598e7]"}
          />
        ))}
        {marks.map(({ seat, text }, index) => {
          const [x, y] = places[index] ?? projection.project(seat.centre);
          const [spotX, spotY] = spots[index] ?? [x, y];
          return (
            <g key={seat.constituency.number}>
              <line x1={spotX} y1={spotY} x2={x} y2={y} className="stroke-neutral-900" />
              <circle cx={spotX} cy={spotY} r="1.8" className="fill-neutral-900" />
              <g transform={`translate(${x} ${y})`}>
                <g className="origin-center motion-safe:animate-pop [transform-box:fill-box]">
                  <circle
                    r="9"
                    className={`stroke-white stroke-[1.5] ${text === null ? "fill-[#184f95]" : "fill-neutral-900"}`}
                  />
                  {text === null ? (
                    <path d={STAR} className="fill-white" />
                  ) : (
                    <text
                      textAnchor="middle"
                      dominantBaseline="central"
                      className="fill-white text-[11px] font-semibold"
                    >
                      {text}
                    </text>
                  )}
                </g>
              </g>
            </g>
          );
        })}
      </svg>
      <p className="mt-2 text-xs text-neutral-600">
        {L.play.mapNote} {L.boundaries}:{" "}
        <a
          href={BOUNDARIES_SOURCE.url}
          target="_blank"
          rel="noopener noreferrer"
          className="underline underline-offset-2 hover:text-neutral-900"
        >
          {BOUNDARIES_SOURCE.name}
        </a>{" "}
        ({BOUNDARIES_SOURCE.licence})
      </p>
    </section>
  );
}
