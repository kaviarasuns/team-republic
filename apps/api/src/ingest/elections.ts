export const USER_AGENT = "TeamRepublicIngest/0.1";

export const PUBLISHER = "Election Commission of India";

export const LICENCE_NOTE =
  "ECI statistical report. No explicit open licence found; reuse status under legal review (product-doc open question 5). See data-sources.md section 1.";

export const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

export const PDF_MIME = "application/pdf";

export const CONSTITUENCY_COUNT = 234;

export const FIRST_ELECTION_ON_2008_BOUNDARIES = 2011;

export const LAST_OLD_REPORT_YEAR = 2006;

export const STATE_NAME = "Tamil Nadu";
export const STATE_CODE = "S22";

export type ListingSource =
  | { readonly kind: "old-site"; readonly url: string }
  | { readonly kind: "report-index"; readonly url: string };

export interface ReportTitles {
  readonly detailed: string;
  readonly winners: string;
  readonly parties: string;
  readonly summary: string | null;
}

export interface KnownGaps {
  readonly pollAdjourned?: readonly number[];
  readonly winnersListOmits?: readonly number[];
}

export interface ReportMisprints {
  readonly electorsBelowVoters?: readonly number[];
  readonly votesDoNotBalance?: readonly number[];
  readonly summaryValidVotes?: true;
}

export interface Report2006Misprints {
  readonly summaryVotes?: readonly number[];
  readonly summaryMargin?: readonly number[];
  readonly summaryPagesWithoutHeading?: readonly number[];
}

export type PdfSource =
  | { readonly format: "pdf"; readonly layout: "2011"; readonly fileName: string }
  | {
      readonly format: "pdf";
      readonly layout: "1967-2001";
      readonly fileName: string;
      readonly misprints?: ReportMisprints;
    }
  | {
      readonly format: "pdf";
      readonly layout: "2006";
      readonly fileName: string;
      readonly misprints: Report2006Misprints;
    };

export type ElectionSource =
  | { readonly format: "xlsx"; readonly reports: ReportTitles }
  | PdfSource;

export interface TnAssemblyElection {
  readonly id: string;
  readonly year: number;
  readonly landingUrl: string;
  readonly listing: ListingSource;
  readonly source: ElectionSource;
  readonly knownGaps?: KnownGaps;
}

const report1967To2001 = (
  year: number,
  docId: number,
  misprints?: ReportMisprints,
): TnAssemblyElection => ({
  id: `tn-ae-${year}`,
  year,
  landingUrl: `https://www.eci.gov.in/statistical-report/ae/${year}/doc/${docId}`,
  listing: {
    kind: "old-site",
    url: `https://www.eci.gov.in/eci-backend/public/api/old-site-statistical-report-data?docid=${docId}`,
  },
  source: {
    format: "pdf",
    layout: "1967-2001",
    fileName: `${year}.pdf`,
    ...(misprints === undefined ? {} : { misprints }),
  },
});

export const TN_ASSEMBLY_ELECTIONS: readonly TnAssemblyElection[] = [
  report1967To2001(1967, 3325),
  report1967To2001(1971, 3326, { electorsBelowVoters: [152, 195] }),
  report1967To2001(1977, 3327),
  report1967To2001(1980, 3328),
  report1967To2001(1984, 3331),
  report1967To2001(1989, 3333, { electorsBelowVoters: [103] }),
  report1967To2001(1991, 3335, { votesDoNotBalance: [172] }),
  report1967To2001(1996, 3336, { summaryValidVotes: true }),
  report1967To2001(2001, 3338),
  {
    id: "tn-ae-2006",
    year: 2006,
    landingUrl: "https://www.eci.gov.in/statistical-report/ae/2006/doc/3339",
    listing: {
      kind: "old-site",
      url: "https://www.eci.gov.in/eci-backend/public/api/old-site-statistical-report-data?docid=3339",
    },
    source: {
      format: "pdf",
      layout: "2006",
      fileName: "2006.pdf",
      misprints: {
        summaryVotes: [5, 45],
        summaryMargin: [6, 9, 11, 49, 61, 94, 221],
        summaryPagesWithoutHeading: [111, 112, 113],
      },
    },
  },
  {
    id: "tn-ae-2011",
    year: 2011,
    landingUrl: "https://www.eci.gov.in/statistical-report/ae/2011/doc/3340",
    listing: {
      kind: "old-site",
      url: "https://www.eci.gov.in/eci-backend/public/api/old-site-statistical-report-data?docid=3340",
    },
    source: { format: "pdf", layout: "2011", fileName: "2011.pdf" },
  },
  {
    id: "tn-ae-2016",
    year: 2016,
    landingUrl:
      "https://old.eci.gov.in/files/file/3473-tamil-nadu-general-legislative-election-2016/",
    listing: {
      kind: "old-site",
      url: "https://www.eci.gov.in/eci-backend/public/api/old-site-statistical-report-data?docid=3473",
    },
    source: {
      format: "xlsx",
      reports: {
        detailed: "Detailed Results",
        winners: "List of Successful Candidates",
        parties: "List Of Political Parties Participated",
        summary: null,
      },
    },
    knownGaps: {
      pollAdjourned: [134, 174],
      winnersListOmits: [25, 30, 44, 48, 105, 172, 208],
    },
  },
  {
    id: "tn-ae-2021",
    year: 2021,
    landingUrl:
      "https://old.eci.gov.in/files/file/13680-tamil-nadu-general-legislative-election-2021/",
    listing: {
      kind: "old-site",
      url: "https://www.eci.gov.in/eci-backend/public/api/old-site-statistical-report-data?docid=13680",
    },
    source: {
      format: "xlsx",
      reports: {
        detailed: "10- Detailed Results",
        winners: "2- List of Successful Candidates",
        parties: "3- List of Political Parties Participated",
        summary: "8- Constituency Data Summary",
      },
    },
  },
  {
    id: "tn-ae-2026",
    year: 2026,
    landingUrl: "https://www.eci.gov.in/statistical-report/ae/2026/26",
    listing: {
      kind: "report-index",
      url: "https://www.eci.gov.in/eci-backend/public/api/election-result?category_id=26",
    },
    source: {
      format: "xlsx",
      reports: {
        detailed: "10-Detailed Results",
        winners: "2-List of Successful Candidates",
        parties: "3-List Of Political Parties Participated",
        summary: "8-Constituency Data Summery Report",
      },
    },
  },
];

export const findTnAssemblyElection = (id: string): TnAssemblyElection | null =>
  TN_ASSEMBLY_ELECTIONS.find((election) => election.id === id) ?? null;

export interface TnAssemblyByeElection {
  readonly id: string;
  readonly year: number;
  readonly month: number;
  readonly constituencyNumber: number;
  readonly termElectionId: string;
  readonly landingUrl: string;
  readonly listing: ListingSource;
  readonly report: string;
}

export const TN_ASSEMBLY_BYE_ELECTIONS: readonly TnAssemblyByeElection[] = [
  {
    id: "tn-be-2023-02-ac098",
    year: 2023,
    month: 2,
    constituencyNumber: 98,
    termElectionId: "tn-ae-2021",
    landingUrl: "https://old.eci.gov.in/files/file/15328-bye-elections-2023-jan-to-june2023/",
    listing: {
      kind: "old-site",
      url: "https://www.eci.gov.in/eci-backend/public/api/old-site-statistical-report-data?docid=15328",
    },
    report: "Tamil Nadu, 98-Erode(EAST) AC",
  },
  {
    id: "tn-be-2024-04-ac233",
    year: 2024,
    month: 4,
    constituencyNumber: 233,
    termElectionId: "tn-ae-2021",
    landingUrl: "https://www.eci.gov.in/statistical-report/be/2024/30",
    listing: {
      kind: "report-index",
      url: "https://www.eci.gov.in/eci-backend/public/api/election-result?category_id=30",
    },
    report: "Tamil Nadu-233-Vilavancode-AC-BYE-2024",
  },
  {
    id: "tn-be-2024-07-ac075",
    year: 2024,
    month: 7,
    constituencyNumber: 75,
    termElectionId: "tn-ae-2021",
    landingUrl: "https://www.eci.gov.in/statistical-report/be/2024/31",
    listing: {
      kind: "report-index",
      url: "https://www.eci.gov.in/eci-backend/public/api/election-result?category_id=31",
    },
    report: "Tamil Nadu-75-Vikravandi-AC-BYE-2024",
  },
  {
    id: "tn-be-2025-02-ac098",
    year: 2025,
    month: 2,
    constituencyNumber: 98,
    termElectionId: "tn-ae-2021",
    landingUrl: "https://www.eci.gov.in/statistical-report/be/2025/12",
    listing: {
      kind: "report-index",
      url: "https://www.eci.gov.in/eci-backend/public/api/election-result?category_id=12",
    },
    report: "98 - Erode (East) Tamil Nadu",
  },
  {
    id: "tn-be-2026-10-ac035",
    year: 2026,
    month: 10,
    constituencyNumber: 35,
    termElectionId: "tn-ae-2026",
    landingUrl: "https://www.eci.gov.in/statistical-report/be/2026/38",
    listing: {
      kind: "report-index",
      url: "https://www.eci.gov.in/eci-backend/public/api/election-result?category_id=38",
    },
    report: "Tamil Nadu, 35-Madurantakam, AC",
  },
  {
    id: "tn-be-2026-10-ac101",
    year: 2026,
    month: 10,
    constituencyNumber: 101,
    termElectionId: "tn-ae-2026",
    landingUrl: "https://www.eci.gov.in/statistical-report/be/2026/38",
    listing: {
      kind: "report-index",
      url: "https://www.eci.gov.in/eci-backend/public/api/election-result?category_id=38",
    },
    report: "Tamil Nadu, 101-Dharapuram, AC",
  },
];

export const FIRST_STORED_BYE_ELECTION_YEAR = Math.min(
  ...TN_ASSEMBLY_BYE_ELECTIONS.map(({ year }) => year),
);

export const findTnAssemblyByeElection = (id: string): TnAssemblyByeElection | null =>
  TN_ASSEMBLY_BYE_ELECTIONS.find((election) => election.id === id) ?? null;

export const byeElectionId = (year: number, month: number, constituencyNumber: number): string =>
  `tn-be-${year}-${String(month).padStart(2, "0")}-ac${String(constituencyNumber).padStart(3, "0")}`;
