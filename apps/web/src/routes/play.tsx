import { useAtomValue } from "@effect/atom-react";
import {
  constituenciesAtom,
  formatDate,
  formatNumber,
  labels,
  type Locale,
} from "@team-republic/client";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Effect } from "effect";
import { AsyncResult, Atom } from "effect/reactivity";
import { useEffect, useMemo, useState } from "react";
import { judgeGuesses, PuzzleBoard } from "../components/puzzle-board.tsx";
import { AsyncResultView } from "../lib/async-result-view.tsx";
import { loadBoundaries } from "../lib/boundaries.ts";
import { msToNextPuzzle, puzzleDate, puzzleDay, seatOfDay } from "../lib/daily-puzzle.ts";
import { readStored, writeStored } from "../lib/device-storage.ts";
import { useLocale } from "../lib/locale.tsx";
import { usePageTitle } from "../lib/page-title.ts";
import {
  type Games,
  isOver,
  parseGames,
  type PuzzleBook,
  puzzleBook,
  recordOf,
  shareText,
} from "../lib/puzzle.ts";
import { useRetry } from "../lib/use-retry.ts";

export interface PlaySearch {
  readonly mode?: "practice" | undefined;
}

export const Route = createFileRoute("/play")({
  validateSearch: (search: Record<string, unknown>): PlaySearch =>
    search.mode === "practice" ? { mode: "practice" } : {},
  component: PlayPage,
});

const seatsAtom = constituenciesAtom();
const shapesAtom = Atom.make(Effect.tryPromise((signal) => loadBoundaries("assembly", signal)));
const bookAtom = Atom.make((get) =>
  AsyncResult.map(
    AsyncResult.all([get(seatsAtom), get(shapesAtom)]),
    ([{ constituencies }, shapes]) => puzzleBook(constituencies, shapes),
  ),
);

const strongButton =
  "min-h-11 cursor-pointer rounded-xl bg-neutral-900 px-4 text-sm font-semibold text-white transition-[background-color,scale] duration-150 ease-out-strong hover:bg-neutral-700 active:scale-95 motion-reduce:transition-none";
const quietButton =
  "min-h-11 cursor-pointer rounded-xl bg-white px-4 text-sm font-medium shadow-[inset_0_0_0_1px_rgb(0_0_0/0.18)] transition-[background-color,scale] duration-150 ease-out-strong hover:bg-neutral-100 active:scale-95 motion-reduce:transition-none";
const modeLink =
  "inline-flex min-h-11 items-center rounded-lg px-3.5 text-sm font-medium text-neutral-700 hover:text-neutral-900 aria-[current=page]:bg-white aria-[current=page]:text-neutral-900 aria-[current=page]:shadow-card";

function PlayPage() {
  const { locale } = useLocale();
  const L = labels[locale];
  const { mode } = Route.useSearch();
  const result = useAtomValue(bookAtom);
  const retry = useRetry(seatsAtom, shapesAtom);
  usePageTitle(L.play.name);
  const exact = { exact: true, includeSearch: true };
  return (
    <div>
      <p className="text-sm font-medium text-neutral-600">{L.play.name}</p>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <h1 className="text-2xl font-semibold tracking-tight">{L.play.question}</h1>
        <nav aria-label={L.play.mode} className="flex gap-0.5 rounded-xl bg-neutral-200/70 p-[3px]">
          <Link to="/play" search={{}} activeOptions={exact} className={modeLink}>
            {L.play.daily}
          </Link>
          <Link to="/play" search={{ mode: "practice" }} activeOptions={exact} className={modeLink}>
            {L.play.practice}
          </Link>
        </nav>
      </div>
      <AsyncResultView
        result={result}
        retry={retry}
        locale={locale}
        onSuccess={(book) => (
          <Puzzle book={book} practising={mode === "practice"} locale={locale} />
        )}
      />
    </div>
  );
}

const useNow = (): number => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const timer = window.setInterval(tick, 15_000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);
  return now;
};

const STORAGE_KEY = "team-republic-puzzle";

const readGames = () => parseGames(readStored(STORAGE_KEY));

interface Practice {
  readonly seat: number;
  readonly guesses: ReadonlyArray<number>;
}

const newPractice = (book: PuzzleBook, avoid: ReadonlyArray<number>): Practice => {
  const seats = [...book.seats.keys()].filter((seat) => !avoid.includes(seat));
  return { seat: seats[Math.floor(Math.random() * seats.length)] ?? 0, guesses: [] };
};

function Puzzle({
  book,
  practising,
  locale,
}: {
  book: PuzzleBook;
  practising: boolean;
  locale: Locale;
}) {
  const L = labels[locale];
  const now = useNow();
  const today = puzzleDay(now);
  const [games, setGames] = useState<Games>(readGames);
  const [isKept, setIsKept] = useState(true);
  const [startedDay, setStartedDay] = useState(() => (today in games ? today : null));
  const [practice, setPractice] = useState(() => newPractice(book, [seatOfDay(today)]));

  useEffect(() => {
    const showOtherTab = () => setGames((shown) => ({ ...shown, ...readGames() }));
    window.addEventListener("storage", showOtherTab);
    return () => window.removeEventListener("storage", showOtherTab);
  }, []);

  if (practising) {
    const answer = book.seats.get(practice.seat);
    if (answer === undefined) return <NoPuzzle locale={locale} />;
    return (
      <>
        <p className="mb-3 text-sm text-neutral-700">{L.play.practiceNote}</p>
        <PuzzleBoard
          key={practice.seat}
          book={book}
          answer={answer}
          guesses={practice.guesses}
          onGuess={(seat) =>
            setPractice({ seat: practice.seat, guesses: [...practice.guesses, seat] })
          }
          actions={
            <button
              type="button"
              onClick={() => setPractice(newPractice(book, [seatOfDay(today), practice.seat]))}
              className={`${strongButton} mt-3`}
            >
              {L.play.another}
            </button>
          }
          locale={locale}
        />
      </>
    );
  }

  const day = startedDay ?? today;
  const guesses = games[day] ?? [];
  const answer = book.seats.get(seatOfDay(day));
  if (answer === undefined) return <NoPuzzle locale={locale} />;

  const guess = (seat: number) => {
    const known = isKept ? { ...games, ...readGames() } : games;
    const made = known[day] ?? [];
    const next =
      made.includes(seat) || isOver(made, answer.constituency.number)
        ? known
        : { ...known, [day]: [...made, seat] };
    setStartedDay(day);
    setGames(next);
    setIsKept(writeStored(STORAGE_KEY, JSON.stringify(next)));
  };

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-sm text-neutral-700">
        <p>{L.play.puzzleOf(formatNumber(day, locale), formatDate(puzzleDate(day), locale))}</p>
        {day === today ? null : (
          <button type="button" onClick={() => setStartedDay(null)} className={strongButton}>
            {L.play.newPuzzle}
          </button>
        )}
      </div>
      <PuzzleBoard
        key={day}
        book={book}
        answer={answer}
        guesses={guesses}
        onGuess={guess}
        actions={
          <>
            <ShareResult
              text={shareText(
                day,
                judgeGuesses(book, guesses, answer).map(({ clue }) => clue),
                locale,
              )}
              locale={locale}
            />
            {day === today ? <Countdown now={now} locale={locale} /> : null}
          </>
        }
        locale={locale}
      />
      {isOver(guesses, answer.constituency.number) || Object.keys(games).length > 1 ? (
        <PlayerRecord games={games} today={today} isKept={isKept} locale={locale} />
      ) : null}
    </>
  );
}

function NoPuzzle({ locale }: { locale: Locale }) {
  return (
    <p role="status" className="rounded-lg bg-white px-4 py-6 text-neutral-700 shadow-card">
      {labels[locale].dataUnavailable}
    </p>
  );
}

function Countdown({ now, locale }: { now: number; locale: Locale }) {
  const minutes = Math.ceil(msToNextPuzzle(now) / 60_000);
  return (
    <p className="mt-3 text-sm text-neutral-600 tabular-nums">
      {labels[locale].play.nextIn(Math.floor(minutes / 60), minutes % 60)}
    </p>
  );
}

function ShareResult({ text, locale }: { text: string; locale: Locale }) {
  const L = labels[locale];
  const [copy, setCopy] = useState<"idle" | "copied" | "failed">("idle");
  const canShare = "share" in navigator;

  const copyText = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopy("copied");
    } catch {
      setCopy("failed");
    }
  };
  const share = async () => {
    try {
      await navigator.share({ text });
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) await copyText();
    }
  };

  return (
    <div className="mt-3">
      <div className="flex flex-wrap gap-2">
        {canShare ? (
          <button type="button" onClick={share} className={strongButton}>
            {L.share}
          </button>
        ) : null}
        <button type="button" onClick={copyText} className={canShare ? quietButton : strongButton}>
          {copy === "copied" ? `✓ ${L.play.copied}` : L.play.copy}
        </button>
      </div>
      <p role="status" className={copy === "failed" ? "mt-2 text-sm text-neutral-700" : "sr-only"}>
        {copy === "failed" ? L.play.copyFailed : copy === "copied" ? L.play.copied : ""}
      </p>
      {copy === "failed" ? (
        <textarea
          readOnly
          aria-label={L.shareResult}
          value={text}
          rows={7}
          onFocus={(event) => event.target.select()}
          className="mt-2 w-full rounded-lg border border-neutral-300 p-2.5 text-sm"
        />
      ) : null}
    </div>
  );
}

function PlayerRecord({
  games,
  today,
  isKept,
  locale,
}: {
  games: Games;
  today: number;
  isKept: boolean;
  locale: Locale;
}) {
  const L = labels[locale].play;
  const record = useMemo(() => recordOf(games, today), [games, today]);
  const most = Math.max(1, ...record.foundIn);
  const figures = [
    [L.daysInARow, record.daysInARow],
    [L.longestRun, record.longestRun],
    [L.played, record.played],
    [L.found, record.found],
  ] as const;
  return (
    <section className="mt-8">
      <h2 className="text-sm font-semibold text-neutral-700">{L.record}</h2>
      <div className="mt-2 grid gap-5 rounded-2xl bg-white p-4 shadow-card sm:p-5 md:grid-cols-2 md:gap-8">
        <dl className="grid grid-cols-2 content-start gap-4">
          {figures.map(([label, value]) => (
            <div key={label} className="flex flex-col-reverse justify-end">
              <dt className="text-sm text-neutral-600">{label}</dt>
              <dd className="text-2xl font-semibold tabular-nums">{formatNumber(value, locale)}</dd>
            </div>
          ))}
        </dl>
        <div>
          <h3 className="text-sm text-neutral-600">{L.guessesNeeded}</h3>
          <dl className="mt-1.5 space-y-1 text-sm tabular-nums">
            {record.foundIn.map((count, index) => (
              <div key={index} className="flex items-center gap-2">
                <dt className="w-3">{index + 1}</dt>
                <dd className="flex flex-1 items-center gap-2">
                  <span
                    aria-hidden
                    className={`h-3.5 min-w-1 rounded-sm ${count === 0 ? "bg-neutral-300" : "bg-[#2a78d6]"}`}
                    style={{ width: `${(85 * count) / most}%` }}
                  />
                  {formatNumber(count, locale)}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
      <p className="mt-2 text-xs text-neutral-600">{isKept ? L.recordNote : L.recordNotKept}</p>
    </section>
  );
}
