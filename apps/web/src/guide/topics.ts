export const CHECKED_ON = "2026-12-27";

export const documentUrls = {
  constitution:
    "https://indiacode.gov.in/pdf-viewer/544213ec-4072-44b2-a6fc-69fb84df2001/2bd776ff-891e-444c-9344-f63df7b299fc",
  act1950: "https://indiacode.gov.in/items/d1511220-9dbc-4108-949f-28e1229e7a44",
  act1951: "https://indiacode.gov.in/items/c6952b2d-766b-49df-8217-41b17a026fd5",
  rules1961: "https://indiacode.gov.in/items/d053a71d-4f4d-495a-9fa4-8a6daa0fc1e2",
  delimitationAct: "https://indiacode.gov.in/items/bfa67611-3da8-4e00-94b2-b7e49c8afd3e",
  rollQuestions: "https://www.eci.gov.in/Documents/Final-ER-FAQ.pdf",
  lateForms: "https://www.eci.gov.in/eci/public/api/document?id=17570",
  stateForms: "https://www.elections.tn.gov.in/Download_Forms.aspx",
  voterPortal: "https://voters.eci.gov.in/",
  voterSearch: "https://electoralsearch.eci.gov.in/",
  electionNotice: "https://www.elections.tn.gov.in/PressRelease2026/1_English.pdf",
  acceptedIds: "https://www.elections.tn.gov.in/BE2026_35and101/ECI%20Press%20Note.pdf",
  initiatives: "https://voters.eci.gov.in/EciInitiatives/30_Initiatives_of_ECI.pdf",
  handbooks: "https://www.eci.gov.in/handbooks-manuals-modelchecklist",
  machineQuestions: "https://www.eci.gov.in/evm-faqs",
  localElections: "https://www.eci.gov.in/faq/1/4",
  assemblyMembers: "https://assembly.tn.gov.in/17thassembly/members.php",
  affidavitForm: "https://www.elections.tn.gov.in/TNLA2026/form%2026.pdf",
  affidavits: "https://affidavit.eci.gov.in/",
  affidavitPortal: "https://www.eci.gov.in/affidavitt-portal",
  conduct: "https://www.eci.gov.in/mcc",
  cvigil: "https://www.eci.gov.in/cvigil-app",
  cvigilInEcinet: "https://www.elections.tn.gov.in/PressRelease2026/ECI_70_English.pdf",
  stateOffice: "https://www.elections.tn.gov.in/",
} as const;

export type GuideDocument = keyof typeof documentUrls;

export interface Topic {
  readonly sources: ReadonlyArray<readonly [document: GuideDocument, place?: string]>;
  readonly act?: GuideDocument;
  readonly phones?: ReadonlyArray<string>;
  readonly pages?: ReadonlyArray<"home" | "mps" | "elections" | "candidates">;
}

export const topics = {
  vote: {
    sources: [["rollQuestions"], ["act1950", "14, 19"], ["act1951", "62"]],
  },
  register: {
    act: "voterPortal",
    sources: [["rollQuestions"], ["stateForms"], ["lateForms"]],
  },
  check: {
    act: "voterSearch",
    phones: ["1950"],
    pages: ["home"],
    sources: [["rollQuestions"], ["voterPortal"], ["electionNotice"]],
  },
  bring: {
    sources: [["acceptedIds"], ["act1951", "62"], ["initiatives"]],
  },
  "polling-station": {
    sources: [["handbooks"], ["machineQuestions"], ["rules1961", "49H–49N"]],
  },
  nota: {
    sources: [["handbooks"], ["rules1961", "64"]],
  },
  roles: {
    pages: ["home", "mps"],
    sources: [
      ["constitution", "81, 170, 243C, 243G, 243R, 243W, 246"],
      ["act1950"],
      ["localElections"],
    ],
  },
  winner: {
    pages: ["elections"],
    sources: [
      ["rules1961", "64"],
      ["act1951", "65"],
      ["constitution", "75, 164, 189"],
      ["act1950"],
    ],
  },
  reserved: {
    pages: ["home"],
    sources: [
      ["act1951", "5, 62"],
      ["constitution", "325, 332"],
      ["act1950"],
      ["delimitationAct", "4, 8, 11"],
    ],
  },
  "bye-election": {
    sources: [["constitution", "190"], ["act1951", "150, 151A"], ["assemblyMembers"]],
  },
  affidavit: {
    act: "affidavits",
    pages: ["candidates"],
    sources: [
      ["affidavitForm"],
      ["rules1961", "4A"],
      ["act1951", "33A, 125A"],
      ["affidavitPortal"],
    ],
  },
  complaint: {
    act: "voterPortal",
    phones: ["1950", "1800 4252 1950"],
    sources: [
      ["act1951", "27, 80A, 81, 130"],
      ["conduct"],
      ["cvigil"],
      ["cvigilInEcinet"],
      ["voterPortal"],
      ["stateOffice"],
    ],
  },
} as const satisfies Record<string, Topic>;

export type GuideTopic = keyof typeof topics;

export const groups = {
  before: ["vote", "register", "check"],
  day: ["bring", "polling-station", "nota"],
  seats: ["roles", "winner", "reserved", "bye-election"],
  candidates: ["affidavit", "complaint"],
} as const satisfies Record<string, ReadonlyArray<GuideTopic>>;

export type GuideGroup = keyof typeof groups;

export interface GuideAnswer {
  readonly question: string;
  readonly text: ReadonlyArray<string>;
  readonly steps?: ReadonlyArray<string>;
  readonly list?: ReadonlyArray<string>;
  readonly more?: ReadonlyArray<string>;
}

export interface GuideText {
  readonly intro: string;
  readonly checked: (date: string) => string;
  readonly contents: string;
  readonly officialSite: string;
  readonly call: string;
  readonly onThisSite: string;
  readonly sources: string;
  readonly copyLink: string;
  readonly copyFailed: string;
  readonly groups: Record<GuideGroup, string>;
  readonly answers: Record<GuideTopic, GuideAnswer>;
  readonly documents: Record<GuideDocument, string>;
  readonly places: Partial<Record<GuideDocument, { readonly one: string; readonly many: string }>>;
}
