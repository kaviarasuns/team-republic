import { formatNumber, labels, type Locale, localizedName } from "@team-republic/client";
import type { ConstituencySummary } from "@team-republic/contracts";
import { type KeyboardEvent, useEffect, useId, useMemo, useRef, useState } from "react";
import { displayName } from "../lib/names.ts";
import { searchSeats } from "../lib/puzzle.ts";

const isTouch = () => window.matchMedia("(pointer: coarse)").matches;

export function SeatCombobox({
  seats,
  guessed,
  onGuess,
  locale,
}: {
  seats: ReadonlyArray<ConstituencySummary>;
  guessed: ReadonlyArray<number>;
  onGuess: (seat: number) => void;
  locale: Locale;
}) {
  const L = labels[locale];
  const id = useId();
  const optionId = (seat: number) => `${id}-${seat}`;
  const formRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<ConstituencySummary | null>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  const seatText = (seat: ConstituencySummary) => {
    const district = seat.district === null ? null : localizedName(seat.district, locale);
    return [displayName(seat.name, locale), district].filter((text) => text !== null).join(" · ");
  };
  const text = picked === null ? query : seatText(picked);
  const matches = useMemo(
    () => searchSeats(seats, picked === null ? query : ""),
    [seats, picked, query],
  );
  const activeSeat = open ? matches[active] : undefined;
  const activeId = activeSeat === undefined ? undefined : optionId(activeSeat.number);

  useEffect(() => {
    if (activeId !== undefined) {
      document.getElementById(activeId)?.scrollIntoView({ block: "nearest" });
    }
  }, [activeId]);

  const show = () => {
    if (open) return;
    setActive(picked === null ? 0 : matches.indexOf(picked));
    setOpen(true);
  };

  const pick = (seat: ConstituencySummary) => {
    if (guessed.includes(seat.number)) return;
    setPicked(seat);
    setOpen(false);
  };

  const submit = () => {
    if (picked === null) {
      inputRef.current?.focus();
      show();
      return;
    }
    if (isTouch()) inputRef.current?.blur();
    else inputRef.current?.focus();
    setPicked(null);
    setQuery("");
    onGuess(picked.number);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return;
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (step !== undefined) {
      event.preventDefault();
      if (open) setActive((active + step + matches.length) % Math.max(1, matches.length));
      else show();
    } else if (event.key === "Enter" && activeSeat !== undefined) {
      event.preventDefault();
      pick(activeSeat);
    } else if (event.key === "Escape") {
      event.preventDefault();
      if (open) {
        setOpen(false);
      } else {
        setPicked(null);
        setQuery("");
      }
    }
  };

  return (
    <form
      ref={formRef}
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
      className="scroll-mt-28"
    >
      <label htmlFor={`${id}-input`} className="text-sm font-medium text-neutral-700">
        {L.play.input}
      </label>
      <div className="relative mt-1 flex gap-2">
        <input
          ref={inputRef}
          id={`${id}-input`}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={activeId}
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="go"
          value={text}
          onChange={(event) => {
            setPicked(null);
            setQuery(event.target.value);
            setActive(0);
            setOpen(true);
          }}
          onFocus={(event) => {
            if (picked !== null) event.target.select();
            if (isTouch()) formRef.current?.scrollIntoView({ block: "start" });
          }}
          onClick={show}
          onBlur={() => setOpen(false)}
          onKeyDown={onKeyDown}
          className="h-12 min-w-0 flex-1 rounded-xl bg-white px-3.5 text-base text-ellipsis shadow-card outline-none focus-visible:shadow-[0_0_0_1px_rgb(0_0_0/0.5),0_0_0_4px_rgb(0_0_0/0.06)]"
        />
        <button
          type="submit"
          className={`h-12 shrink-0 cursor-pointer rounded-xl px-4 text-sm font-semibold transition-[background-color,color,scale] duration-150 ease-out-strong active:scale-95 motion-reduce:transition-none ${
            picked === null
              ? "bg-neutral-200 text-neutral-700 hover:bg-neutral-300"
              : "bg-neutral-900 text-white hover:bg-neutral-700"
          }`}
        >
          {L.play.guess}
        </button>
        <ul
          id={`${id}-list`}
          role="listbox"
          aria-label={L.play.input}
          hidden={!open || matches.length === 0}
          onMouseDown={(event) => event.preventDefault()}
          className="absolute inset-x-0 top-full z-10 mt-1.5 max-h-60 overflow-y-auto overscroll-contain rounded-xl bg-white p-1 shadow-[0_0_0_1px_rgb(0_0_0/0.08),0_12px_32px_rgb(0_0_0/0.16)] md:max-h-72"
        >
          {matches.map((seat, index) => {
            const isGuessed = guessed.includes(seat.number);
            return (
              <li
                key={seat.number}
                id={optionId(seat.number)}
                role="option"
                aria-selected={index === active}
                aria-disabled={isGuessed}
                onClick={() => pick(seat)}
                className="flex min-h-11 cursor-pointer flex-wrap items-baseline content-center gap-x-2 rounded-lg px-2.5 py-1 hover:bg-neutral-100 aria-disabled:cursor-default aria-disabled:text-neutral-500 aria-selected:bg-neutral-200/70"
              >
                <span className="font-medium">{displayName(seat.name, locale)}</span>
                <span className="text-sm text-neutral-600">
                  {isGuessed
                    ? L.play.alreadyGuessed
                    : seat.district === null
                      ? null
                      : localizedName(seat.district, locale)}
                </span>
              </li>
            );
          })}
        </ul>
        {open && matches.length === 0 ? (
          <p className="absolute inset-x-0 top-full z-10 mt-1.5 rounded-xl bg-white p-3.5 text-sm text-neutral-700 shadow-[0_0_0_1px_rgb(0_0_0/0.08),0_12px_32px_rgb(0_0_0/0.16)]">
            {L.noSearchResults}
          </p>
        ) : null}
      </div>
      <p role="status" className="sr-only">
        {!open
          ? ""
          : matches.length === 0
            ? L.noSearchResults
            : L.matching(formatNumber(matches.length, locale))}
      </p>
    </form>
  );
}
