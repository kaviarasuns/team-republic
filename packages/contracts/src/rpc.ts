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

export const REPORT_DETAILS_MAX = 2000;

export const REPORT_CONTACT_MAX = 200;

export class ElectionRpcs extends RpcGroup.make(
  Rpc.make("ListElections", {
    payload: {},
    success: ElectionList,
  }),
  Rpc.make("ListConstituencies", {
    payload: { electionId: Schema.optional(ElectionId) },
    success: ConstituencyList,
    error: Schema.Union([ElectionNotFound, DataUnavailable]),
  }),
  Rpc.make("GetElectionMap", {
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
  Rpc.make("ReportPhoto", {
    payload: {
      photoId: PhotoId,
      reporterRole: PhotoReporterRole,
      reason: PhotoReportReason,
      details: Schema.String.check(Schema.isMaxLength(REPORT_DETAILS_MAX)),
      contact: Schema.optional(Schema.String.check(Schema.isMaxLength(REPORT_CONTACT_MAX))),
    },
    success: Schema.Struct({ status: Schema.Literal("hidden") }),
    error: PhotoNotFound,
  }),
  Rpc.make("ListPhotoCredits", {
    payload: {},
    success: PhotoCredits,
  }),
) {}

export const RPC_PATH = "/rpc";
