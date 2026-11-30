/**
 * Tamil Nadu Assembly general elections and bye-elections the importer can
 * load, and the facts shared by every ECI statistical report it reads.
 */

export const USER_AGENT = "TeamRepublicIngest/0.1 (+https://github.com/kaviarasus/team-republic)";

export const PUBLISHER = "Election Commission of India";

export const LICENCE_NOTE =
  "ECI statistical report. No explicit open licence found; reuse status under legal review (product-doc open question 5). See data-sources.md section 1.";

export const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

export const PDF_MIME = "application/pdf";

/** Tamil Nadu has had 234 assembly constituencies since the 2008 delimitation. */
export const CONSTITUENCY_COUNT = 234;

export const STATE_NAME = "Tamil Nadu";
export const STATE_CODE = "S22";

/**
 * Where ECI lists an election's report files.
 *
 * - `old-site`: `old-site-statistical-report-data?docid=…`, used for reports
 *   carried over from old.eci.gov.in (2021 and earlier). One entry per file,
 *   PDF and XLSX listed separately under `record_realname`.
 * - `report-index`: `election-result?category_id=…`, used by eci.gov.in for
 *   2024 and later. One entry per report with a `title` and an `xlsx_url`.
 */
export type ListingSource =
  | { readonly kind: "old-site"; readonly url: string }
  | { readonly kind: "report-index"; readonly url: string };

/**
 * The listing titles of the reports the importer reads, exactly as ECI prints
 * them. `summary` is null when ECI publishes the constituency summary as PDF
 * only (2016): reservation then comes from a printed "(SC)"/"(ST)" name
 * suffix alone, the district is not stored, and electors and NOTA are not
 * cross-checked against a second file.
 */
export interface ReportTitles {
  readonly detailed: string;
  readonly winners: string;
  readonly parties: string;
  readonly summary: string | null;
}

/**
 * Gaps in one year's files, each listed so the importer checks it instead of
 * skipping a test. Every entry must still be true of the file: an AC listed
 * here that the file does print is an error.
 */
export interface KnownGaps {
  /**
   * ACs whose poll was adjourned or countermanded. Detailed Results lists
   * their candidates with every vote and electors cell blank. They are not
   * stored for this election.
   */
  readonly pollAdjourned?: readonly number[];
  /** ACs with a result that the successful-candidates list leaves out. */
  readonly winnersListOmits?: readonly number[];
}

/**
 * The files an election is read from: four XLSX reports (2016 on), or the
 * whole statistical report as one text PDF in a known layout (2011).
 */
export type ElectionSource =
  | { readonly format: "xlsx"; readonly reports: ReportTitles }
  | { readonly format: "pdf"; readonly layout: "2011"; readonly fileName: string };

export interface TnAssemblyElection {
  readonly id: string;
  readonly year: number;
  /** The public page a reader can open to find the same files. */
  readonly landingUrl: string;
  readonly listing: ListingSource;
  readonly source: ElectionSource;
  readonly knownGaps?: KnownGaps;
}

/**
 * General elections. ECI's statistical-report index also lists 1967, 1971,
 * 1977, 1980, 1984, 1989, 1991, 1996, 2001 and 2006, each as a single text
 * PDF (old-site docids 3325–3339) with no XLSX. Only the 2011 PDF layout is
 * read so far, so those years are not configured. See README "Results data".
 */
export const TN_ASSEMBLY_ELECTIONS: readonly TnAssemblyElection[] = [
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
        // "Constituency Data Summry" is published as PDF only.
        summary: null,
      },
    },
    knownGaps: {
      // Polls in 134 Aravakurichi and 174 Thanjavur were held on 19 Nov 2016,
      // after this report; ECI's bye-election list for July-Dec 2016 has them.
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
        // ECI's own spelling.
        summary: "8-Constituency Data Summery Report",
      },
    },
  },
];

/** The configured election with this id, or null. */
export const findTnAssemblyElection = (id: string): TnAssemblyElection | null =>
  TN_ASSEMBLY_ELECTIONS.find((election) => election.id === id) ?? null;

/**
 * One Assembly bye-election: one constituency, one ECI "Index Card" XLSX.
 *
 * Election id: `tn-be-<yyyy>-<mm>-ac<nnn>`, the year and month of the poll and
 * the three-digit AC number, for example `tn-be-2023-02-ac098`. Ids sort in
 * poll order, and the importer checks the year, month and AC number against
 * the file.
 */
export interface TnAssemblyByeElection {
  readonly id: string;
  readonly year: number;
  /** Month of the poll, 1-12, as printed in the file's "Date(s) Of Poll". */
  readonly month: number;
  readonly constituencyNumber: number;
  /**
   * The general election whose Assembly term this bye-election falls in. It
   * must be stored first, with a result for the same AC number.
   */
  readonly termElectionId: string;
  readonly landingUrl: string;
  readonly listing: ListingSource;
  /** The report title in the listing, exactly as ECI prints it. */
  readonly report: string;
}

/**
 * Tamil Nadu Assembly bye-elections since the 2021 general election that ECI
 * publishes as XLSX. The bye-election index (eci.gov.in/statistical-reports)
 * lists one file per constituency.
 */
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

/** The configured bye-election with this id, or null. */
export const findTnAssemblyByeElection = (id: string): TnAssemblyByeElection | null =>
  TN_ASSEMBLY_BYE_ELECTIONS.find((election) => election.id === id) ?? null;

/** The id a bye-election must have: `tn-be-<yyyy>-<mm>-ac<nnn>`. */
export const byeElectionId = (year: number, month: number, constituencyNumber: number): string =>
  `tn-be-${year}-${String(month).padStart(2, "0")}-ac${String(constituencyNumber).padStart(3, "0")}`;
