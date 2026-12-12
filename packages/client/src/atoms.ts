import type { CandidateId, ConstituencyId, ElectionId } from "@team-republic/contracts";
import { ElectionClient } from "./rpc-client.ts";

/** Every stored election, newest year first. */
export const electionsAtom = ElectionClient.query("ListElections", {});

export const constituenciesAtom = (electionId?: ElectionId) =>
  ElectionClient.query("ListConstituencies", electionId === undefined ? {} : { electionId });

/** Every constituency's winner and margin in one election; omit the id for the latest. */
export const electionMapAtom = (electionId?: ElectionId) =>
  ElectionClient.query("GetElectionMap", electionId === undefined ? {} : { electionId });

/**
 * Reactivity key of every query that shows candidate photos. A photo report
 * hides the photo on the server at once; passing this key with the report
 * refetches those queries, so no cached screen keeps showing it.
 */
export const PHOTO_REACTIVITY_KEYS = ["photos"] as const;

export const constituencyResultAtom = (constituencyId: ConstituencyId) =>
  ElectionClient.query(
    "GetConstituencyResult",
    { constituencyId },
    { reactivityKeys: PHOTO_REACTIVITY_KEYS },
  );

export const candidateProfileAtom = (candidateId: CandidateId) =>
  ElectionClient.query(
    "GetCandidateProfile",
    { candidateId },
    { reactivityKeys: PHOTO_REACTIVITY_KEYS },
  );

/** Credits for every photo the app shows, for the photo credits page. */
export const photoCreditsAtom = ElectionClient.query(
  "ListPhotoCredits",
  {},
  { reactivityKeys: PHOTO_REACTIVITY_KEYS },
);

/**
 * "Report this photo". Call with
 * `{ payload: { photoId, reporterRole, reason, details, contact }, reactivityKeys: PHOTO_REACTIVITY_KEYS }`.
 */
export const reportPhotoAtom = ElectionClient.mutation("ReportPhoto");
