import type { Labels } from "@team-republic/client";
import type { SourceRef } from "@team-republic/contracts";
import type { ReactNode } from "react";
import { useLabels } from "./locale.tsx";

function sourceTooltip(ref: SourceRef, L: Labels): string {
  const parts: string[] = [ref.title];
  if (ref.sheet) {
    parts.push(L.sourceSheet(ref.sheet));
  }
  if (ref.row != null) {
    parts.push(L.sourceRow(ref.row));
  }
  if (ref.page != null) {
    parts.push(L.page(ref.page));
  }
  return parts.join(" · ");
}

export function SourceLink({
  source,
  children,
  className,
}: {
  source: SourceRef;
  children: ReactNode;
  className?: string;
}) {
  const L = useLabels();
  return (
    <a
      href={source.url}
      target="_blank"
      rel="noopener noreferrer"
      title={sourceTooltip(source, L)}
      className={
        className ??
        "text-neutral-800 underline decoration-neutral-400 underline-offset-2 hover:decoration-neutral-800"
      }
    >
      {children}
    </a>
  );
}
