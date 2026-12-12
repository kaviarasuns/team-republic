import type { PhotoReportReason, PhotoReporterRole } from "@team-republic/contracts";
import { Context, type Effect } from "effect";
import type { PhotoRecord } from "./selection.ts";

export interface PhotoCreditRow extends PhotoRecord {
  readonly candidateId: string;
  readonly candidateNameEn: string | null;
  readonly candidateNameTa: string | null;
  readonly electionYear: number;
}

export interface EciEntryRow {
  readonly candidacyId: string;
  readonly profileUrl: string;
  readonly checkedAt: Date;
}

export interface PhotoReportInput {
  readonly photoId: string;
  readonly reporterRole: PhotoReporterRole;
  readonly reason: PhotoReportReason;
  readonly details: string;
  readonly contact: string | null;
}

export class PhotoRepository extends Context.Service<
  PhotoRepository,
  {
    readonly listForCandidacies: (
      candidacyIds: ReadonlyArray<string>,
    ) => Effect.Effect<ReadonlyArray<PhotoRecord>>;
    readonly findPhoto: (id: string) => Effect.Effect<PhotoRecord | null>;
    readonly findEciEntries: (
      candidacyIds: ReadonlyArray<string>,
    ) => Effect.Effect<ReadonlyArray<EciEntryRow>>;
    readonly listCreditRows: Effect.Effect<ReadonlyArray<PhotoCreditRow>>;
    readonly reportPhoto: (input: PhotoReportInput) => Effect.Effect<boolean>;
  }
>()("PhotoRepository") {}
