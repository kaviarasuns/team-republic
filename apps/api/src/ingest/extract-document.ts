import { Effect } from "effect";
import { Database } from "../db/database.ts";
import * as t from "../db/schema.ts";
import { sha256Of } from "../photos/store-photo.ts";
import { ObjectStorage } from "../storage/object-storage.ts";
import { IngestError } from "./errors.ts";

export interface ExtractDocument {
  readonly publisher: string;
  readonly title: string;
  readonly landingUrl: string;
  readonly downloadUrl: string;
  readonly fileName: string;
  readonly folder: string;
  readonly licenceNote: string;
  readonly retrievedAt: Date;
  readonly kept: unknown;
}

export const storeExtract = ({ folder, kept, ...document }: ExtractDocument) =>
  Effect.gen(function* () {
    const db = yield* Database;
    const storage = yield* ObjectStorage;
    const body = new TextEncoder().encode(`${JSON.stringify(kept, null, 2)}\n`);
    const sha256 = sha256Of(body);
    const storageKey = `${folder}/${sha256}.json`;
    yield* Effect.gen(function* () {
      if (yield* storage.exists(storageKey)) return;
      yield* storage.put({ key: storageKey, body, contentType: "application/json", sha256 });
    }).pipe(
      Effect.mapError(
        (error) => new IngestError({ message: `archive ${error.key}: ${String(error.cause)}` }),
      ),
    );
    const fields = {
      ...document,
      mediaType: "application/json",
      byteSize: body.byteLength,
      storageKey,
    };
    const [source] = yield* db
      .insert(t.sourceDocument)
      .values({ ...fields, sha256 })
      .onConflictDoUpdate({ target: t.sourceDocument.sha256, set: fields })
      .returning({ id: t.sourceDocument.id });
    if (source === undefined) {
      return yield* new IngestError({ message: "source document upsert returned no row" });
    }
    return source.id;
  });
