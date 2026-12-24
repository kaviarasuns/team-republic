import type { ListingSource } from "../ingest/elections.ts";

export const LOK_SABHA_SEATS = 39;

export const LOK_SABHA_ELECTION = {
  id: "tn-ls-2024",
  year: 2024,
  lokSabha: 18,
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
