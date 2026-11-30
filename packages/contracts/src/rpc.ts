import { Schema } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";
import {
  CandidateId,
  CandidateProfile,
  ConstituencyId,
  ConstituencyList,
  ConstituencyResult,
  ElectionId,
  ElectionList,
  ElectionMap,
  PhotoCredits,
  PhotoId,
  PhotoReportReason,
  PhotoReporterRole,
} from "./domain.ts";
import {
  CandidateNotFound,
  ConstituencyNotFound,
  DataUnavailable,
  ElectionNotFound,
  PhotoNotFound,
} from "./errors.ts";

export class ElectionRpcs extends RpcGroup.make(
  /** Elections with stored results, newest year first; empty before any ingest. */
  Rpc.make("ListElections", {
    payload: {},
    success: ElectionList,
  }),
  Rpc.make("ListConstituencies", {
    /** Omit electionId to use the latest general election. */
    payload: { electionId: Schema.optional(ElectionId) },
    success: ConstituencyList,
    error: Schema.Union([ElectionNotFound, DataUnavailable]),
  }),
  /** Every constituency's winner and margin in one election, for the map. */
  Rpc.make("GetElectionMap", {
    /** Omit electionId to use the latest general election. */
    payload: { electionId: Schema.optional(ElectionId) },
    success: ElectionMap,
    error: Schema.Union([ElectionNotFound, DataUnavailable]),
  }),
  Rpc.make("GetConstituencyResult", {
    payload: { constituencyId: ConstituencyId },
    success: ConstituencyResult,
    error: ConstituencyNotFound,
  }),
  Rpc.make("GetCandidateProfile", {
    payload: { candidateId: CandidateId },
    success: CandidateProfile,
    error: CandidateNotFound,
  }),
  /**
   * "Report this photo". The photo is hidden at once and stays hidden until
   * staff review the report.
   */
  Rpc.make("ReportPhoto", {
    payload: {
      photoId: PhotoId,
      reporterRole: PhotoReporterRole,
      reason: PhotoReportReason,
      details: Schema.String.check(Schema.isMaxLength(2000)),
      contact: Schema.optional(Schema.String.check(Schema.isMaxLength(200))),
    },
    success: Schema.Struct({ status: Schema.Literal("hidden") }),
    error: PhotoNotFound,
  }),
  /** Credits for every photo the app currently shows, for the attributions page. */
  Rpc.make("ListPhotoCredits", {
    payload: {},
    success: PhotoCredits,
  }),
) {}

export const RPC_PATH = "/rpc";
