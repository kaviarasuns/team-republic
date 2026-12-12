import type { CandidateId, ConstituencyId, ElectionId } from "@team-republic/contracts";
import { ElectionClient } from "./rpc-client.ts";

const CACHE = { timeToLive: "10 minutes" } as const;

export const PHOTO_REACTIVITY_KEYS = ["photos"] as const;

const PHOTO_QUERY = { ...CACHE, reactivityKeys: PHOTO_REACTIVITY_KEYS };

export const electionsAtom = ElectionClient.query("ListElections", {}, CACHE);

export const electionMapAtom = (electionId?: ElectionId) =>
  ElectionClient.query("GetElectionMap", electionId === undefined ? {} : { electionId }, CACHE);

export const constituencyResultAtom = (constituencyId: ConstituencyId) =>
  ElectionClient.query("GetConstituencyResult", { constituencyId }, PHOTO_QUERY);

export const candidateProfileAtom = (candidateId: CandidateId) =>
  ElectionClient.query("GetCandidateProfile", { candidateId }, PHOTO_QUERY);

export const photoCreditsAtom = ElectionClient.query("ListPhotoCredits", {}, PHOTO_QUERY);

export const reportPhotoAtom = ElectionClient.mutation("ReportPhoto");
