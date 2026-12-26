import type {
  CandidateId,
  ConstituencyId,
  ElectionId,
  House,
  PartyId,
} from "@team-republic/contracts";
import { AsyncResult, Atom } from "effect/reactivity";
import { latestAssemblyElections, latestSeatResults } from "./latest-results.ts";
import { ElectionClient } from "./rpc-client.ts";

export const electionsAtom = ElectionClient.query("ListElections", {});

export const constituenciesAtom = (electionId?: ElectionId) =>
  ElectionClient.query("ListConstituencies", electionId === undefined ? {} : { electionId });

export const electionMapAtom = (electionId?: ElectionId) =>
  ElectionClient.query("GetElectionMap", electionId === undefined ? {} : { electionId });

export const voteShareChangeAtom = (electionId: ElectionId, partyId?: PartyId) =>
  ElectionClient.query(
    "GetVoteShareChange",
    partyId === undefined ? { electionId } : { electionId, partyId },
  );

export const electionOverviewsAtom = ElectionClient.query("ListElectionOverviews", {});

export const electionSummaryAtom = (electionId: ElectionId) =>
  ElectionClient.query("GetElectionSummary", { electionId });

export const recordsAtom = (house: House) => ElectionClient.query("GetRecords", { house });

export const latestElectionMapAtom = electionMapAtom();

export const shownElectionMapAtom = Atom.family((electionId: ElectionId) =>
  Atom.readable(
    (get) => {
      const list = get(electionsAtom);
      if (AsyncResult.isFailure(list)) return get(electionMapAtom(electionId));
      return AsyncResult.flatMap(list, ({ elections }) =>
        get(
          elections.find(({ kind }) => kind === "general")?.id === electionId
            ? latestElectionMapAtom
            : electionMapAtom(electionId),
        ),
      );
    },
    (refresh) => {
      refresh(latestElectionMapAtom);
      refresh(electionMapAtom(electionId));
    },
  ),
);

export const latestSeatResultsAtom = Atom.make((get) =>
  AsyncResult.flatMap(get(electionsAtom), ({ elections }) =>
    AsyncResult.map(
      AsyncResult.all(latestAssemblyElections(elections).map(({ id }) => get(electionMapAtom(id)))),
      latestSeatResults,
    ),
  ),
);

export const PHOTO_REACTIVITY_KEYS = ["photos"] as const;

export const constituencyResultAtom = (constituencyId: ConstituencyId) =>
  ElectionClient.query(
    "GetConstituencyResult",
    { constituencyId },
    { reactivityKeys: PHOTO_REACTIVITY_KEYS },
  );

export const lokSabhaElectionsAtom = ElectionClient.query("ListLokSabhaElections", {});

export const mpsAtom = ElectionClient.query(
  "ListMps",
  {},
  { reactivityKeys: PHOTO_REACTIVITY_KEYS },
);

export const lokSabhaSeatAtom = (constituencyId: ConstituencyId) =>
  ElectionClient.query(
    "GetLokSabhaSeat",
    { constituencyId },
    { reactivityKeys: PHOTO_REACTIVITY_KEYS },
  );

export const assemblySeatMpAtom = (constituencyId: ConstituencyId) =>
  ElectionClient.query("GetAssemblySeatMp", { constituencyId });

export const assemblySeatHistoryAtom = (constituencyId: ConstituencyId) =>
  ElectionClient.query("GetAssemblySeatHistory", { constituencyId });

export const districtsAtom = ElectionClient.query("ListDistricts", {});

export const districtAtom = (slug: string) =>
  ElectionClient.query("GetDistrict", { slug }, { reactivityKeys: PHOTO_REACTIVITY_KEYS });

export const candidateSearchAtom = (query: string) =>
  ElectionClient.query("SearchCandidates", { query });

export const candidateProfileAtom = (candidateId: CandidateId) =>
  ElectionClient.query(
    "GetCandidateProfile",
    { candidateId },
    { reactivityKeys: PHOTO_REACTIVITY_KEYS },
  );

export const partiesAtom = ElectionClient.query("ListParties", {});

export const partyAtom = (partyId: PartyId) => ElectionClient.query("GetParty", { partyId });

export const partyElectionSeatsAtom = (partyId: PartyId, electionId: ElectionId) =>
  ElectionClient.query("GetPartyElectionSeats", { partyId, electionId });

export const photoCreditsAtom = ElectionClient.query(
  "ListPhotoCredits",
  {},
  { reactivityKeys: PHOTO_REACTIVITY_KEYS },
);

export const reportPhotoAtom = ElectionClient.mutation("ReportPhoto");
