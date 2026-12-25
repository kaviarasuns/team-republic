import { apiUrl, initials, labels, type Locale } from "@team-republic/client";
import type { CandidatePhoto, LocalizedName } from "@team-republic/contracts";
import { useState } from "react";
import { displayName } from "../lib/names.ts";

const SIZES = {
  sm: "h-10 w-8 text-xs",
  md: "h-20 w-16 text-xl",
  lg: "h-40 w-32 text-3xl",
} as const;

export function CandidateAvatar({
  name,
  photo,
  locale,
  size,
}: {
  name: LocalizedName;
  photo: CandidatePhoto | null;
  locale: Locale;
  size: keyof typeof SIZES;
}) {
  const [failed, setFailed] = useState(false);
  const box = `${SIZES[size]} shrink-0 overflow-hidden rounded-md`;

  if (photo !== null && !failed) {
    return (
      <img
        src={apiUrl(photo.path)}
        alt={labels[locale].photoOf(displayName(name, locale))}
        width={photo.width}
        height={photo.height}
        loading="lazy"
        decoding="async"
        onError={() => setFailed(true)}
        className={`${box} bg-neutral-100 object-cover object-top`}
      />
    );
  }

  return (
    <span
      aria-hidden
      className={`${box} flex select-none items-center justify-center bg-neutral-200 font-medium text-neutral-600`}
    >
      {initials(name, locale)}
    </span>
  );
}
