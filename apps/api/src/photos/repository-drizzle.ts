import { and, eq, inArray, ne } from "drizzle-orm";
import { Effect, Layer } from "effect";
import { Database } from "../db/database.ts";
import * as t from "../db/schema.ts";
import { PhotoRepository } from "./repository.ts";
import type { PhotoRecord } from "./selection.ts";

const photoColumns = {
  id: t.candidatePhoto.id,
  candidacyId: t.candidatePhoto.candidacyId,
  source: t.candidatePhoto.source,
  sourcePageUrl: t.candidatePhoto.sourcePageUrl,
  width: t.candidatePhoto.width,
  height: t.candidatePhoto.height,
  licenceCode: t.candidatePhoto.licenceCode,
  licenceUrl: t.candidatePhoto.licenceUrl,
  creditText: t.candidatePhoto.creditText,
  commercialOk: t.candidatePhoto.commercialOk,
  reviewStatus: t.candidatePhoto.reviewStatus,
  takedownStatus: t.candidatePhoto.takedownStatus,
  storageKey: t.candidatePhoto.storageKey,
  mediaType: t.candidatePhoto.mediaType,
};

const isUuid = (value: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

/** Postgres caps bind parameters; a constituency or profile never comes near this. */
const MAX_IDS = 5000;

export const PhotoRepositoryDrizzle = Layer.effect(
  PhotoRepository,
  Effect.gen(function* () {
    const db = yield* Database;
    const run = <A, E>(query: Effect.Effect<A, E>) => query.pipe(Effect.orDie);

    const validIds = (ids: ReadonlyArray<string>) => ids.filter(isUuid).slice(0, MAX_IDS);

    return PhotoRepository.of({
      listForCandidacies: (candidacyIds) => {
        const ids = validIds(candidacyIds);
        if (ids.length === 0) return Effect.succeed([]);
        return run(
          db
            .select(photoColumns)
            .from(t.candidatePhoto)
            .where(inArray(t.candidatePhoto.candidacyId, ids)),
        ) as Effect.Effect<ReadonlyArray<PhotoRecord>>;
      },

      findPhoto: (id) =>
        isUuid(id)
          ? run(
              db.select(photoColumns).from(t.candidatePhoto).where(eq(t.candidatePhoto.id, id)),
            ).pipe(Effect.map((rows) => (rows[0] as PhotoRecord | undefined) ?? null))
          : Effect.succeed(null),

      findEciEntries: (candidacyIds) => {
        const ids = validIds(candidacyIds);
        if (ids.length === 0) return Effect.succeed([]);
        return run(
          db
            .select({
              candidacyId: t.eciAffidavitEntry.candidacyId,
              profileUrl: t.eciAffidavitEntry.profileUrl,
              checkedAt: t.eciAffidavitEntry.checkedAt,
            })
            .from(t.eciAffidavitEntry)
            .where(inArray(t.eciAffidavitEntry.candidacyId, ids)),
        );
      },

      listCreditRows: run(
        db
          .select({
            ...photoColumns,
            candidateId: t.candidacy.candidateId,
            candidateNameEn: t.candidate.nameEn,
            candidateNameTa: t.candidate.nameTa,
            electionYear: t.election.year,
          })
          .from(t.candidatePhoto)
          .innerJoin(t.candidacy, eq(t.candidacy.id, t.candidatePhoto.candidacyId))
          .innerJoin(t.candidate, eq(t.candidate.id, t.candidacy.candidateId))
          .innerJoin(t.election, eq(t.election.id, t.candidacy.electionId))
          .where(
            and(
              eq(t.candidatePhoto.takedownStatus, "none"),
              ne(t.candidatePhoto.reviewStatus, "rejected"),
            ),
          ),
      ),

      reportPhoto: (input) =>
        isUuid(input.photoId)
          ? run(
              db.transaction((tx) =>
                Effect.gen(function* () {
                  const rows = yield* tx
                    .select({ id: t.candidatePhoto.id, sha256: t.candidatePhoto.sha256 })
                    .from(t.candidatePhoto)
                    .where(eq(t.candidatePhoto.id, input.photoId));
                  const photo = rows[0];
                  if (photo === undefined) return false;
                  yield* tx.insert(t.photoReport).values({
                    candidatePhotoId: photo.id,
                    photoSha256: photo.sha256,
                    reporterRole: input.reporterRole,
                    reason: input.reason,
                    details: input.details,
                    contact: input.contact,
                  });
                  yield* tx
                    .update(t.candidatePhoto)
                    .set({ takedownStatus: "hidden" })
                    .where(
                      and(
                        eq(t.candidatePhoto.id, photo.id),
                        eq(t.candidatePhoto.takedownStatus, "none"),
                      ),
                    );
                  return true;
                }),
              ),
            )
          : Effect.succeed(false),
    });
  }),
);
