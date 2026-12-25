import type { House } from "@team-republic/contracts";
import {
  FIRST_ELECTION_ON_2008_BOUNDARIES,
  type ListingSource,
  STATE_NAME,
} from "../ingest/elections.ts";
import type { SeatMisprint } from "./seat-misprints.ts";

export const LOK_SABHA_SEATS = 39;

const OLD_FILES = "https://www.eci.gov.in/eci-backend/public/api/old-site-statistical-report-data";

export const oldFile = (docId: number, fileName: string) => ({
  listing: { kind: "old-site", url: `${OLD_FILES}?docid=${docId}` } satisfies ListingSource,
  fileName,
});

export type OldFile = ReturnType<typeof oldFile>;

export const LOK_SABHA_ELECTION = {
  id: "tn-ls-2024",
  year: 2024,
  lokSabha: 18,
  layout: "2024",
  landingUrl: "https://www.eci.gov.in/general-election-to-loksabha-2024-statistical-reports",
  listing: {
    kind: "report-index",
    url: "https://www.eci.gov.in/eci-backend/public/api/election-result?category_id=1",
  } satisfies ListingSource,
  reports: {
    parties: "3.List of Political Parties Participated",
    winners: "4.List of Successful Candidate",
    results: "33.Constituency Wise Detailed Result",
    segments: "34.Details of Assembly Segment of PC",
  },
} as const;

export interface PartyRewrite {
  readonly printed: string;
  readonly name: string;
  readonly abbreviation: string;
}

export interface SegmentPartyMisprint {
  readonly seat: string;
  readonly candidate: string;
  readonly printed: string;
  readonly party: string;
}

export interface WinnerPartyMisprint {
  readonly seat: string;
  readonly printed: string;
  readonly party: string;
}

export interface OldLokSabhaElection {
  readonly id: string;
  readonly year: number;
  readonly lokSabha: number;
  readonly layout: "2009" | "2014-2019";
  readonly landingUrl: string;
  readonly nameEn: string;
  readonly files: {
    readonly parties: OldFile;
    readonly winners: OldFile;
    readonly results: OldFile;
    readonly segments: OldFile;
    readonly indexCard?: OldFile;
  };
  readonly listedParties: readonly PartyRewrite[];
  readonly winnerParties: readonly WinnerPartyMisprint[];
  readonly segmentParties: readonly SegmentPartyMisprint[];
}

export const OLD_LOK_SABHA_ELECTIONS: readonly OldLokSabhaElection[] = [
  {
    id: "tn-ls-2019",
    year: 2019,
    lokSabha: 17,
    layout: "2014-2019",
    landingUrl: "https://www.eci.gov.in/statistical-report/ge/2019/cat/1359",
    nameEn: "General Election to Lok Sabha 2019",
    files: {
      parties: oldFile(10989, "3 - List Of Political Parties Participated.xls"),
      winners: oldFile(10987, "4 - List Of Successful Candidate.xls"),
      results: oldFile(10929, "33.Constituency_Wise_Detailed_Result.xls"),
      segments: oldFile(10927, "34.Details_Of_Assembly_Segment_Of_PC.xls"),
      indexCard: oldFile(11007, "VELLORE PC RESULT.pdf"),
    },
    listedParties: [
      { printed: "CPIM", name: "Communist Party of India (Marxist)", abbreviation: "CPM" },
    ],
    winnerParties: [
      { seat: "Coimbatore", printed: "CPIM", party: "CPM" },
      { seat: "Madurai", printed: "CPIM", party: "CPM" },
    ],
    segmentParties: [
      { seat: "Coimbatore", candidate: "NATARAJAN. P.R", printed: "CPIM", party: "CPM" },
      { seat: "Karur", candidate: "Saraswathi K", printed: "IND", party: "INCP" },
      { seat: "Madurai", candidate: "VENKATESAN S", printed: "CPIM", party: "CPM" },
    ],
  },
  {
    id: "tn-ls-2014",
    year: 2014,
    lokSabha: 16,
    layout: "2014-2019",
    landingUrl: "https://www.eci.gov.in/statistical-report/ge/2014/cat/97",
    nameEn: "General Election to Lok Sabha 2014",
    files: {
      parties: oldFile(2844, "List of Political Parties Participated.xlsx"),
      winners: oldFile(2843, "List of Successful Candidates.xlsx"),
      results: oldFile(2785, "Constituency wise detailed result.xlsx"),
      segments: oldFile(2780, "Details of Assembly segment of PC.xls"),
    },
    listedParties: [],
    winnerParties: [],
    segmentParties: [],
  },
  {
    id: "tn-ls-2009",
    year: 2009,
    lokSabha: 15,
    layout: "2009",
    landingUrl: "https://www.eci.gov.in/statistical-report/ge/2009/cat/98",
    nameEn: "General Election to Lok Sabha 2009",
    files: {
      parties: oldFile(3161, "List Of Political Parties Participated.pdf"),
      winners: oldFile(2883, "List Of Successful Candidate.pdf"),
      results: oldFile(2857, "Constituency Wise Detailed Result.pdf"),
      segments: oldFile(2849, "Details Of Assembly Segments Of PC.pdf"),
    },
    listedParties: [],
    winnerParties: [],
    segmentParties: [],
  },
];

export const FIRST_LOK_SABHA_ELECTION_ON_2008_BOUNDARIES = 2009;

export const firstElectionOn2008Boundaries: Readonly<Record<House, number>> = {
  assembly: FIRST_ELECTION_ON_2008_BOUNDARIES,
  lok_sabha: FIRST_LOK_SABHA_ELECTION_ON_2008_BOUNDARIES,
};

const FIRST_ELECTION_ON_EACH_MAP = [1967, 1977, FIRST_LOK_SABHA_ELECTION_ON_2008_BOUNDARIES];

export const yearsOnTheSameMap = (year: number): { readonly from: number; readonly to: number } => {
  const from = FIRST_ELECTION_ON_EACH_MAP.findLast((first) => first <= year) ?? year;
  const next = FIRST_ELECTION_ON_EACH_MAP.find((first) => first > year);
  return { from, to: next === undefined ? Number.MAX_SAFE_INTEGER : next - 1 };
};

export interface VolumeLokSabhaElection {
  readonly id: string;
  readonly year: number;
  readonly lokSabha: number;
  readonly layout: "volumes-1967-1999" | "volumes-2004";
  readonly landingUrl: string;
  readonly nameEn: string;
  readonly stateName: string;
  readonly files: {
    readonly volumeOne: OldFile;
    readonly volumeTwo: OldFile;
    readonly candidates: OldFile | null;
  };
  readonly misprints: readonly SeatMisprint[];
  readonly candidatesNumberedOutOfOrder: readonly number[];
}

const volumes = (
  year: number,
  lokSabha: number,
  docId: number,
  details: Partial<
    Pick<
      VolumeLokSabhaElection,
      "layout" | "stateName" | "misprints" | "candidatesNumberedOutOfOrder"
    >
  > & { readonly candidatesDocId?: number } = {},
): VolumeLokSabhaElection => {
  const { candidatesDocId, ...rest } = details;
  return {
    id: `tn-ls-${year}`,
    year,
    lokSabha,
    layout: "volumes-1967-1999",
    landingUrl: `https://www.eci.gov.in/statistical-report/ge/${year}/doc/${docId}`,
    nameEn: `General Election to Lok Sabha ${year}`,
    stateName: STATE_NAME.toUpperCase(),
    files: {
      volumeOne: oldFile(docId, `${year} (Vol I).pdf`),
      volumeTwo: oldFile(docId, `${year} (Vol II).pdf`),
      candidates: candidatesDocId === undefined ? null : oldFile(candidatesDocId, `GE_${year}.xls`),
    },
    misprints: [],
    candidatesNumberedOutOfOrder: [],
    ...rest,
  };
};

export const VOLUME_LOK_SABHA_ELECTIONS: readonly VolumeLokSabhaElection[] = [
  volumes(2004, 14, 4126, {
    layout: "volumes-2004",
    candidatesDocId: 4064,
    misprints: [{ seat: 33, figure: "summary postal votes", printed: 2612, correct: 2614 }],
  }),
  volumes(1999, 13, 4125, { candidatesDocId: 4062 }),
  volumes(1998, 12, 4124, { candidatesDocId: 4060 }),
  volumes(1996, 11, 4123, { candidatesNumberedOutOfOrder: [1, 16] }),
  volumes(1991, 10, 4121, {
    candidatesNumberedOutOfOrder: [2, 3, 4, 10, 13, 15, 21, 23, 25, 26, 28, 29, 30],
  }),
  volumes(1989, 9, 4120, { candidatesNumberedOutOfOrder: [16] }),
  volumes(1984, 8, 4118, { candidatesNumberedOutOfOrder: [1, 24] }),
  volumes(1980, 7, 4117),
  volumes(1977, 6, 4116, { candidatesNumberedOutOfOrder: [31] }),
  volumes(1971, 5, 4115, {
    stateName: "Tamil Nadu",
    misprints: [{ seat: 6, figure: "summary contested", printed: 7, correct: 3 }],
  }),
  volumes(1967, 4, 4114, { stateName: "Madras" }),
];

export const LOK_SABHA_ELECTION_IDS: readonly string[] = [
  LOK_SABHA_ELECTION.id,
  ...OLD_LOK_SABHA_ELECTIONS.map((election) => election.id),
  ...VOLUME_LOK_SABHA_ELECTIONS.map((election) => election.id),
];
