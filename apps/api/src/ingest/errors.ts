import { Data } from "effect";

export class IngestError extends Data.TaggedError("IngestError")<{
  readonly message: string;
}> {}

export function ingestFail(message: string): never {
  throw new IngestError({ message });
}
