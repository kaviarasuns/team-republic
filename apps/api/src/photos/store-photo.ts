import { createHash } from "node:crypto";
import { and, eq, inArray, ne } from "drizzle-orm";
import { Data, Effect } from "effect";
import { Database } from "../db/database.ts";
import * as t from "../db/schema.ts";
import { ObjectStorage } from "../storage/object-storage.ts";
import { inspectJpeg, stripJpegMetadata } from "./jpeg.ts";
import { inspectPng, isPng, stripPngMetadata } from "./png.ts";

export class PhotoImportError extends Data.TaggedError("PhotoImportError")<{
  readonly message: string;
}> {}

export interface NewPhoto {
  readonly candidacyId: string;
  readonly source: t.PhotoSourceKind;
  readonly sourcePageUrl: string;
  readonly fileUrl: string;
  /** The original JPEG or PNG bytes; metadata is stripped before storing. */
  readonly bytes: Uint8Array;
  readonly licenceCode: string;
  readonly licenceUrl: string | null;
  readonly authorText: string | null;
  readonly creditText: string;
  readonly attributionRequired: boolean;
  readonly shareAlike: boolean;
  readonly modified: boolean;
  readonly commercialOk: "yes" | "no" | "unknown";
  readonly reviewStatus: "auto" | "reviewed";
  readonly permissionDocRef: string | null;
}

/**
 * Strips metadata and reads the size. Some files on the ECI portal are PNGs
 * with a .jpg name, so the format is taken from the bytes, not the URL.
 */
export const prepareImage = (bytes: Uint8Array) => {
  if (isPng(bytes)) {
    const stripped = stripPngMetadata(bytes);
    return { stripped, size: inspectPng(stripped), mediaType: "image/png", extension: "png" };
  }
  const stripped = stripJpegMetadata(bytes);
  return { stripped, size: inspectJpeg(stripped), mediaType: "image/jpeg", extension: "jpg" };
};

export const sha256Of = (bytes: Uint8Array): string =>
  createHash("sha256").update(bytes).digest("hex");

/**
 * Strips metadata, stores our copy in object storage under its SHA-256, and
 * inserts or replaces the candidacy's photo from this source. A photo whose
 * bytes have an open or upheld report stays hidden, so re-running an import
 * never brings a taken-down photo back. Staff decisions (reviewed/rejected)
 * on an unchanged photo are kept.
 */
export const storePhoto = (photo: NewPhoto) =>
  Effect.gen(function* () {
    const db = yield* Database;
    const storage = yield* ObjectStorage;

    const prepared = yield* Effect.try({
      try: () => prepareImage(photo.bytes),
      catch: (cause) =>
        new PhotoImportError({
          message: `not a usable JPEG or PNG (${cause instanceof Error ? cause.message : String(cause)})`,
        }),
    });
    // Reports are keyed by the original bytes' hash as well, so either form is caught.
    const originalSha = sha256Of(photo.bytes);
    const sha256 = sha256Of(prepared.stripped);
    const storageKey = `photos/${photo.source}/${sha256}.${prepared.extension}`;

    if (!(yield* storage.exists(storageKey))) {
      yield* storage.put({
        key: storageKey,
        body: prepared.stripped,
        contentType: prepared.mediaType,
        sha256,
      });
    }

    const reported = yield* db
      .select({ id: t.photoReport.id })
      .from(t.photoReport)
      .where(
        and(
          inArray(t.photoReport.photoSha256, [sha256, originalSha]),
          ne(t.photoReport.status, "rejected"),
        ),
      )
      .limit(1);

    const existing = yield* db
      .select({
        sha256: t.candidatePhoto.sha256,
        reviewStatus: t.candidatePhoto.reviewStatus,
        takedownStatus: t.candidatePhoto.takedownStatus,
        commercialOk: t.candidatePhoto.commercialOk,
      })
      .from(t.candidatePhoto)
      .where(
        and(
          eq(t.candidatePhoto.candidacyId, photo.candidacyId),
          eq(t.candidatePhoto.source, photo.source),
        ),
      );
    const previous = existing[0];
    const unchanged = previous !== undefined && previous.sha256 === sha256;

    const values = {
      candidacyId: photo.candidacyId,
      source: photo.source,
      sourcePageUrl: photo.sourcePageUrl,
      fileUrl: photo.fileUrl,
      retrievedAt: new Date(),
      mediaType: prepared.mediaType,
      sha256,
      byteSize: prepared.stripped.byteLength,
      width: prepared.size.width,
      height: prepared.size.height,
      storageKey,
      licenceCode: photo.licenceCode,
      licenceUrl: photo.licenceUrl,
      authorText: photo.authorText,
      creditText: photo.creditText,
      attributionRequired: photo.attributionRequired,
      shareAlike: photo.shareAlike,
      modified: photo.modified,
      // A person's decision on these exact bytes outlives a re-import.
      commercialOk:
        unchanged && previous.reviewStatus !== "auto" ? previous.commercialOk : photo.commercialOk,
      reviewStatus:
        unchanged && previous.reviewStatus !== "auto" ? previous.reviewStatus : photo.reviewStatus,
      permissionDocRef: photo.permissionDocRef,
      takedownStatus:
        reported.length > 0
          ? ("hidden" as const)
          : unchanged
            ? previous.takedownStatus
            : ("none" as const),
    };

    yield* db
      .insert(t.candidatePhoto)
      .values(values)
      .onConflictDoUpdate({
        target: [t.candidatePhoto.candidacyId, t.candidatePhoto.source],
        set: values,
      });
    return { sha256, hidden: values.takedownStatus !== "none" };
  });
