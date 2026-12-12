import { useAtomValue } from "@effect/atom-react";
import { electionsAtom, labels, type Locale } from "@team-republic/client";
import type { ElectionId } from "@team-republic/contracts";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useId } from "react";

export function YearPicker({
  selected,
  onSelect,
  locale,
}: {
  selected: ElectionId | null;
  onSelect: (electionId: ElectionId) => void;
  locale: Locale;
}) {
  const id = useId();
  const result = useAtomValue(electionsAtom);
  if (AsyncResult.isFailure(result)) return null;
  const elections = AsyncResult.isSuccess(result)
    ? result.value.elections.filter((election) => election.kind === "general")
    : null;
  if (elections !== null && elections.length < 2) return null;
  const value = selected ?? elections?.[0]?.id ?? "";

  return (
    <div className="flex items-center gap-3">
      <label htmlFor={id} className="text-sm font-medium text-neutral-700">
        {labels[locale].electionYear}
      </label>
      <select
        id={id}
        value={value}
        onChange={(event) => onSelect(event.target.value as ElectionId)}
        disabled={elections === null}
        className="min-w-24 rounded-lg border border-neutral-300 bg-white px-3 py-2 text-base shadow-sm"
      >
        {(elections ?? []).map((election) => (
          <option key={election.id} value={election.id}>
            {election.year}
          </option>
        ))}
      </select>
    </div>
  );
}
