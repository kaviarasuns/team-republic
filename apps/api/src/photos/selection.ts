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
  readonly eciEnabled: boolean;
}

export const isDisplayable = (photo: PhotoRecord, policy: PhotoPolicy): boolean => {
  if (photo.takedownStatus !== "none" || photo.reviewStatus === "rejected") return false;
  if (photo.source === "eci") return policy.eciEnabled;
  return photo.commercialOk === "yes";
};

const sourceRank = (source: PhotoSourceKind): number => PHOTO_SOURCES.indexOf(source);

export const pickPhoto = <P extends PhotoRecord>(
  photos: ReadonlyArray<P>,
  policy: PhotoPolicy,
): P | null =>
  [...photos]
    .filter((photo) => isDisplayable(photo, policy))
    .sort((a, b) => sourceRank(a.source) - sourceRank(b.source))[0] ?? null;

export const allOrNone = <P>(chosen: ReadonlyArray<P | null>): ReadonlyArray<P | null> =>
  chosen.length > 0 && chosen.every((photo) => photo !== null) ? chosen : chosen.map(() => null);
