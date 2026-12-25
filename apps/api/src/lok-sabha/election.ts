import type { ListingSource } from "../ingest/elections.ts";

export const LOK_SABHA_SEATS = 39;

const OLD_FILES = "https://www.eci.gov.in/eci-backend/public/api/old-site-statistical-report-data";

const oldFile = (docId: number, fileName: string) => ({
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

const FIRST_ELECTION_ON_EACH_MAP = [2009];

export const yearsOnTheSameMap = (year: number): { readonly from: number; readonly to: number } => {
  const from = FIRST_ELECTION_ON_EACH_MAP.findLast((first) => first <= year) ?? year;
  const next = FIRST_ELECTION_ON_EACH_MAP.find((first) => first > year);
  return { from, to: next === undefined ? Number.MAX_SAFE_INTEGER : next - 1 };
};

export const LOK_SABHA_ELECTION_IDS: readonly string[] = [
  LOK_SABHA_ELECTION.id,
  ...OLD_LOK_SABHA_ELECTIONS.map((election) => election.id),
];
