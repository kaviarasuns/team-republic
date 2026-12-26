import { isOnTodaysBoundaries, labels, type Locale } from "@team-republic/client";
import type { Election } from "@team-republic/contracts";
import { forgetMySeat, isMySeatStored, saveMySeat, useMySeat } from "../lib/my-seat.ts";

export function SaveMySeat({
  election,
  seat,
  locale,
}: {
  election: Election;
  seat: number;
  locale: Locale;
}) {
  const L = labels[locale];
  const isSaved = useMySeat() === seat;
  if (election.house !== "assembly" || !isOnTodaysBoundaries(election)) return null;
  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5">
      <button
        type="button"
        onClick={() => (isSaved ? forgetMySeat() : saveMySeat(seat))}
        className="min-h-11 rounded-lg border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-900 hover:bg-neutral-100"
      >
        {isSaved ? L.removeMySeat : L.saveMySeat}
      </button>
      <span role="status" className="text-sm text-neutral-700">
        {isSaved ? (isMySeatStored() ? `✓ ${L.savedMySeat}` : L.mySeatNotKept) : ""}
      </span>
    </div>
  );
}
