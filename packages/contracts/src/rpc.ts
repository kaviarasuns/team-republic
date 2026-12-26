import { Schema } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";
import {
  AssemblySeatHistory,
  AssemblySeatMp,
  CandidateId,
  CandidateProfile,
  CandidateSearch,
  ConstituencyId,
  ConstituencyList,
  ConstituencyResult,
  DistrictList,
  DistrictRecord,
  ElectionId,
  ElectionList,
  ElectionMap,
  ElectionOverviewList,
  ElectionRecords,
  ElectionSummary,
  House,
  LokSabhaElectionList,
  LokSabhaSeat,
  MpList,
  PartyElectionSeats,
  PartyId,
  PartyList,
  PartyRecord,
  PhotoCredits,
  PhotoId,
  PhotoReportReason,
  PhotoReporterRole,
  VoteShareChange,
} from "./domain.ts";
import {
  CandidateNotFound,
  ConstituencyNotFound,
  DataUnavailable,
  DistrictNotFound,
  ElectionNotFound,
  PartyNotFound,
  PhotoNotFound,
} from "./errors.ts";

export const REPORT_DETAILS_MAX = 2000;

export const REPORT_CONTACT_MAX = 200;

export const CANDIDATE_QUERY_MAX = 100;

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
  Rpc.make("GetVoteShareChange", {
    payload: { electionId: Schema.optional(ElectionId), partyId: Schema.optional(PartyId) },
    success: VoteShareChange,
    error: Schema.Union([ElectionNotFound, DataUnavailable]),
  }),
  Rpc.make("ListElectionOverviews", {
    payload: {},
    success: ElectionOverviewList,
  }),
  Rpc.make("GetElectionSummary", {
    payload: { electionId: ElectionId },
    success: ElectionSummary,
    error: ElectionNotFound,
  }),
  Rpc.make("GetRecords", {
    payload: { house: House },
    success: ElectionRecords,
    error: DataUnavailable,
  }),
  Rpc.make("GetConstituencyResult", {
    payload: { constituencyId: ConstituencyId },
    success: ConstituencyResult,
    error: ConstituencyNotFound,
  }),
  Rpc.make("ListLokSabhaElections", {
    payload: {},
    success: LokSabhaElectionList,
  }),
  Rpc.make("ListMps", {
    payload: {},
    success: MpList,
    error: DataUnavailable,
  }),
  Rpc.make("GetLokSabhaSeat", {
    payload: { constituencyId: ConstituencyId },
    success: LokSabhaSeat,
    error: ConstituencyNotFound,
  }),
  Rpc.make("GetAssemblySeatMp", {
    payload: { constituencyId: ConstituencyId },
    success: AssemblySeatMp,
    error: ConstituencyNotFound,
  }),
  Rpc.make("GetAssemblySeatHistory", {
    payload: { constituencyId: ConstituencyId },
    success: AssemblySeatHistory,
    error: ConstituencyNotFound,
  }),
  Rpc.make("ListDistricts", {
    payload: {},
    success: DistrictList,
  }),
  Rpc.make("GetDistrict", {
    payload: { slug: Schema.String },
    success: DistrictRecord,
    error: DistrictNotFound,
  }),
  Rpc.make("SearchCandidates", {
    payload: { query: Schema.String.check(Schema.isMaxLength(CANDIDATE_QUERY_MAX)) },
    success: CandidateSearch,
  }),
  Rpc.make("GetCandidateProfile", {
    payload: { candidateId: CandidateId },
    success: CandidateProfile,
    error: CandidateNotFound,
  }),
  Rpc.make("ListParties", {
    payload: {},
    success: PartyList,
  }),
  Rpc.make("GetParty", {
    payload: { partyId: PartyId },
    success: PartyRecord,
    error: PartyNotFound,
  }),
  Rpc.make("GetPartyElectionSeats", {
    payload: { partyId: PartyId, electionId: ElectionId },
    success: PartyElectionSeats,
    error: Schema.Union([PartyNotFound, ElectionNotFound]),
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
