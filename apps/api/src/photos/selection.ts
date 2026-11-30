/**
 * Which stored photo, if any, the app may show for a candidacy. These rules
 * carry the 2026-11-30 product decision (option G in eci-photos-legal.md);
 * the API applies them to every response and to the photo bytes route.
 */
import { PHOTO_SOURCES, type PhotoSourceKind } from "../db/schema.ts";

export interface PhotoRecord {
  readonly id: string;
  readonly candidacyId: string;
  readonly source: PhotoSourceKind;
  readonly sourcePageUrl: string;
  readonly width: number;
  readonly height: number;
  readonly licenceCode: string;
  readonly licenceUrl: string | null;
  readonly creditText: string;
  readonly commercialOk: "yes" | "no" | "unknown";
  readonly reviewStatus: "auto" | "reviewed" | "rejected";
  readonly takedownStatus: "none" | "hidden" | "removed";
  readonly storageKey: string;
  readonly mediaType: string;
}

export interface PhotoPolicy {
  /** PHOTOS_ECI_ENABLED: local development only until the lawyer clears option B. */
  readonly eciEnabled: boolean;
}

/**
 * A photo may be shown when nobody has reported it, staff have not rejected
 * it, and its licence allows commercial use. ECI photos have no licence
 * (commercial use "unknown"); they are shown only while the ECI switch is on.
 */
export const isDisplayable = (photo: PhotoRecord, policy: PhotoPolicy): boolean => {
  if (photo.takedownStatus !== "none" || photo.reviewStatus === "rejected") return false;
  if (photo.source === "eci") return policy.eciEnabled;
  return photo.commercialOk === "yes";
};

const sourceRank = (source: PhotoSourceKind): number => PHOTO_SOURCES.indexOf(source);

/** The first displayable photo in the product doc's source order, or null. */
export const pickPhoto = <P extends PhotoRecord>(
  photos: ReadonlyArray<P>,
  policy: PhotoPolicy,
): P | null =>
  [...photos]
    .filter((photo) => isDisplayable(photo, policy))
    .sort((a, b) => sourceRank(a.source) - sourceRank(b.source))[0] ?? null;

/**
 * A constituency's candidate list shows photos for all its candidates or for
 * none (product-doc open question 9). Takes each candidacy's chosen photo and
 * returns the photos to show, all null when any candidacy has none.
 */
export const allOrNone = <P>(chosen: ReadonlyArray<P | null>): ReadonlyArray<P | null> =>
  chosen.length > 0 && chosen.every((photo) => photo !== null) ? chosen : chosen.map(() => null);
