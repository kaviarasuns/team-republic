import { oldFile, type OldFile } from "./election.ts";

export interface WorkbookByeElection {
  readonly source: "workbook";
  readonly id: string;
  readonly year: number;
  readonly seatNumber: number;
  readonly termElectionId: string;
  readonly printedYear: number;
  readonly printedSeat: string;
  readonly winnerName?: { readonly printed: string; readonly name: string };
  readonly independents?: readonly string[];
}

export interface CardByeElection {
  readonly source: "card";
  readonly id: string;
  readonly year: number;
  readonly seatNumber: number;
  readonly termElectionId: string;
  readonly landingUrl: string;
  readonly file: OldFile;
}

export type LokSabhaByeElection = WorkbookByeElection | CardByeElection;

export const byeElectionId = (year: number, seatNumber: number): string =>
  `tn-ls-be-${year}-pc${String(seatNumber).padStart(2, "0")}`;

export const WORKBOOK = {
  landingUrl: "https://old.eci.gov.in/files/file/2511-details-of-bye-elections-from-1952-to-1995/",
  file: oldFile(2511, "Bye-election-results1952-1995.xlsx"),
  sheet: "Lok sabha",
} as const;

const workbook = (
  printedYear: number,
  printedSeat: string,
  termElectionId: string,
  details: Partial<Pick<WorkbookByeElection, "year" | "winnerName" | "independents">> = {},
): WorkbookByeElection => {
  const year = details.year ?? printedYear;
  const seatNumber = Number.parseInt(printedSeat, 10);
  return {
    source: "workbook",
    id: byeElectionId(year, seatNumber),
    seatNumber,
    termElectionId,
    printedYear,
    printedSeat,
    ...details,
    year,
  };
};

export const WORKBOOK_BYE_ELECTIONS: readonly WorkbookByeElection[] = [
  workbook(1967, "2-MADRAS SOUTH", "tn-ls-1967"),
  workbook(1969, "39-NAGERCOIL", "tn-ls-1967", {
    winnerName: { printed: "K.NADAR", name: "K. KAMARAJ NADAR" },
  }),
  workbook(1971, "13-KRISHNAGIRI", "tn-ls-1971", { independents: ["O.A.V.DESIGAN"] }),
  workbook(1971, "19-POLLACHI", "tn-ls-1971"),
  workbook(1980, "30-NAGAPATTINAM", "tn-ls-1977", { year: 1979 }),
  workbook(1980, "31-THANJAVUR", "tn-ls-1977", { year: 1979 }),
  workbook(1982, "25-PERIYAKULAM", "tn-ls-1980", {
    winnerName: { printed: "JAKKAY.S.T.K", name: "S.T.K. JAKKAYAN" },
  }),
  workbook(1985, "38-TIRUCHENDUR", "tn-ls-1984"),
  workbook(1993, "22-Palani", "tn-ls-1991"),
];

export const ASSEMBLY_SEATS_ON_THE_LOK_SABHA_SHEET: readonly string[] = ["13-Mylapore"];

export const PARTIES_FOUNDED_WITHIN_THE_TERM: ReadonlyMap<string, string> = new Map([
  ["INC", "Indian National Congress"],
  ["INC(I)", "Indian National Congress (I)"],
]);

export const CARD_BYE_ELECTIONS: readonly CardByeElection[] = [
  {
    source: "card",
    id: byeElectionId(2021, 39),
    year: 2021,
    seatNumber: 39,
    termElectionId: "tn-ls-2019",
    landingUrl: "https://www.eci.gov.in/statistical-report/be/2021/doc/13640",
    file: oldFile(13640, "PC 39- Kanniyakumari (Tamil Nadu).xlsx"),
  },
];

export const LOK_SABHA_BYE_ELECTIONS: readonly LokSabhaByeElection[] = [
  ...WORKBOOK_BYE_ELECTIONS,
  ...CARD_BYE_ELECTIONS,
];

export interface UnpublishedByeElection {
  readonly termElectionId: string;
  readonly seatNumber: number;
  readonly member: string;
}

export const PARLIAMENT_MEMBER_LIST = "https://sansad.in/ls/members";

export const UNPUBLISHED_BYE_ELECTIONS: readonly UnpublishedByeElection[] = [
  { termElectionId: "tn-ls-1971", seatNumber: 18, member: "Parvathi Krishnan" },
  { termElectionId: "tn-ls-1971", seatNumber: 23, member: "K. Mayathever" },
  { termElectionId: "tn-ls-1999", seatNumber: 27, member: "Dalit Ezhilmalai" },
];
