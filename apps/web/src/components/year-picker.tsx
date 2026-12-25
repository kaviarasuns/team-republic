import { useAtomValue } from "@effect/atom-react";
import { electionsAtom, labels, type Locale, lokSabhaElectionsAtom } from "@team-republic/client";
import type { Election, ElectionId } from "@team-republic/contracts";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useId } from "react";

interface PickerProps {
  className?: string;
  selected: ElectionId | null;
  onSelect: (electionId: ElectionId) => void;
  locale: Locale;
}

export function YearPicker(props: PickerProps) {
  const result = useAtomValue(electionsAtom);
  if (!AsyncResult.isSuccess(result)) return null;
  return (
    <ElectionSelect
      {...props}
      label={labels[props.locale].electionYear}
      elections={result.value.elections.filter((election) => election.kind === "general")}
    />
  );
}

export function LokSabhaYearPicker(props: PickerProps) {
  const result = useAtomValue(lokSabhaElectionsAtom);
  if (!AsyncResult.isSuccess(result)) return null;
  return (
    <ElectionSelect
      {...props}
      label={labels[props.locale].lokSabhaYear}
      elections={result.value.elections}
    />
  );
}

function ElectionSelect({
  elections,
  label,
  selected,
  onSelect,
  className = "mb-4",
}: PickerProps & { elections: ReadonlyArray<Election>; label: string }) {
  const id = useId();
  if (elections.length < 2) return null;
  const value = selected ?? elections[0]?.id ?? "";

  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <label htmlFor={id} className="text-sm font-medium text-neutral-700">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(event) => onSelect(event.target.value as ElectionId)}
        className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-base shadow-sm"
      >
        {elections.map((election) => (
          <option key={election.id} value={election.id}>
            {election.year}
          </option>
        ))}
      </select>
    </div>
  );
}
