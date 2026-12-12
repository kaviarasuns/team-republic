import { PHOTO_PATH_PREFIX } from "@team-republic/contracts";
import { Effect, Layer } from "effect";
import { HttpRouter, HttpServerResponse } from "effect/http";
import { PhotoConfig } from "../config.ts";
import { PhotoRepository } from "../photos/repository.ts";
import { isDisplayable } from "../photos/selection.ts";
import { ObjectStorage } from "../storage/object-storage.ts";

export const PhotoRoutesLive = Layer.unwrap(
  Effect.gen(function* () {
    const photos = yield* PhotoRepository;
    const storage = yield* ObjectStorage;
    const policy = yield* PhotoConfig;

    const notFound = HttpServerResponse.text("Not found", { status: 404 });

    return HttpRouter.add(
      "GET",
      `${PHOTO_PATH_PREFIX}:id`,
      Effect.gen(function* () {
        const { id } = yield* HttpRouter.params;
        if (id === undefined) return notFound;
        const photo = yield* photos.findPhoto(id);
        if (photo === null || !isDisplayable(photo, policy)) return notFound;
        const bytes = yield* storage.get(photo.storageKey).pipe(
          Effect.tapError((error) =>
            Effect.logError("Photo bytes could not be read", { id, key: error.key }),
          ),
          Effect.orElseSucceed(() => null),
        );
        if (bytes === null) return notFound;
        return HttpServerResponse.uint8Array(bytes, {
          contentType: photo.mediaType,
          headers: {
            "cache-control": "public, max-age=300",
            "x-content-type-options": "nosniff",
          },
        });
      }),
    );
  }),
);
