import type { AffidavitDetails } from "@team-republic/contracts";
import { sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  bigint,
  bigserial,
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { nameKey } from "./name-key.ts";

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

export const sourceDocument = pgTable(
  "source_document",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    publisher: text("publisher").notNull(),
    title: text("title").notNull(),
    landingUrl: text("landing_url").notNull(),
    downloadUrl: text("download_url").notNull(),
    fileName: text("file_name").notNull(),
    mediaType: text("media_type").notNull(),
    sha256: text("sha256").notNull(),
    byteSize: integer("byte_size").notNull(),
    storageKey: text("storage_key").notNull(),
    licenceNote: text("licence_note").notNull(),
    retrievedAt: timestamp("retrieved_at", { withTimezone: true }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [unique("source_document_sha256_unique").on(t.sha256)],
);

export const election = pgTable(
  "election",
  {
    id: text("id").primaryKey(),
    house: text("house", { enum: ["assembly", "lok_sabha"] })
      .notNull()
      .default("assembly"),
    kind: text("kind", { enum: ["general", "bye"] }).notNull(),
    stateCode: text("state_code").notNull(),
    year: integer("year").notNull(),
    termElectionId: text("term_election_id").references((): AnyPgColumn => election.id),
    nameEn: text("name_en"),
    nameTa: text("name_ta"),
    sourceDocumentId: uuid("source_document_id")
      .notNull()
      .references(() => sourceDocument.id),
    createdAt: createdAt(),
  },
  (t) => [
    index("election_state_year_idx").on(t.stateCode, t.year),
    index("election_term_idx").on(t.termElectionId),
    check("election_bye_has_term", sql`(${t.kind} = 'bye') = (${t.termElectionId} is not null)`),
  ],
);

export const delimitation = pgTable("delimitation", {
  id: text("id").primaryKey(),
  nameEn: text("name_en"),
  nameTa: text("name_ta"),
  effectiveFromYear: integer("effective_from_year"),
  sourceDocumentId: uuid("source_document_id")
    .notNull()
    .references(() => sourceDocument.id),
  createdAt: createdAt(),
});

export const constituency = pgTable(
  "constituency",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    electionId: text("election_id")
      .notNull()
      .references(() => election.id),
    delimitationId: text("delimitation_id").references(() => delimitation.id),
    number: integer("number").notNull(),
    nameEn: text("name_en"),
    nameTa: text("name_ta"),
    reservation: text("reservation", { enum: ["GEN", "SC", "ST"] }),
    districtEn: text("district_en"),
    districtTa: text("district_ta"),
    electors: integer("electors"),
    notaVotes: integer("nota_votes"),
    sourceDocumentId: uuid("source_document_id")
      .notNull()
      .references(() => sourceDocument.id),
    sourceSheet: text("source_sheet"),
    sourceRow: integer("source_row"),
    sourcePage: integer("source_page"),
    createdAt: createdAt(),
  },
  (t) => [unique("constituency_election_number_unique").on(t.electionId, t.number)],
);

export const acDistrict = pgTable(
  "ac_district",
  {
    stateCode: text("state_code").notNull(),
    acNumber: integer("ac_number").notNull(),
    fromElectionYear: integer("from_election_year").notNull(),
    acNameEn: text("ac_name_en").notNull(),
    acNameTa: text("ac_name_ta").notNull(),
    reservation: text("reservation", { enum: ["GEN", "SC", "ST"] }).notNull(),
    districtNumber: integer("district_number").notNull(),
    districtEn: text("district_en").notNull(),
    districtTa: text("district_ta").notNull(),
    sourceDocumentEnId: uuid("source_document_en_id")
      .notNull()
      .references(() => sourceDocument.id),
    sourceDocumentTaId: uuid("source_document_ta_id")
      .notNull()
      .references(() => sourceDocument.id),
    sourceRow: integer("source_row").notNull(),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.stateCode, t.acNumber] })],
);

export const lokSabhaSeatName = pgTable(
  "lok_sabha_seat_name",
  {
    stateCode: text("state_code").notNull(),
    number: integer("number").notNull(),
    fromElectionYear: integer("from_election_year").notNull(),
    nameEn: text("name_en").notNull(),
    nameTa: text("name_ta").notNull(),
    reservation: text("reservation", { enum: ["GEN", "SC", "ST"] }).notNull(),
    sourceDocumentEnId: uuid("source_document_en_id")
      .notNull()
      .references(() => sourceDocument.id),
    sourceDocumentTaId: uuid("source_document_ta_id")
      .notNull()
      .references(() => sourceDocument.id),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.stateCode, t.number] })],
);

export const constituencyLineage = pgTable(
  "constituency_lineage",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    predecessorId: uuid("predecessor_id")
      .notNull()
      .references(() => constituency.id),
    successorId: uuid("successor_id")
      .notNull()
      .references(() => constituency.id),
    relation: text("relation", { enum: ["continued", "renamed", "split", "merged"] }).notNull(),
    sourceDocumentId: uuid("source_document_id")
      .notNull()
      .references(() => sourceDocument.id),
    sourcePage: integer("source_page"),
    createdAt: createdAt(),
  },
  (t) => [unique("constituency_lineage_pair_unique").on(t.predecessorId, t.successorId)],
);

export const party = pgTable(
  "party",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    key: text("key").notNull(),
    abbreviation: text("abbreviation"),
    nameEn: text("name_en"),
    nameTa: text("name_ta"),
    sourceDocumentId: uuid("source_document_id")
      .notNull()
      .references(() => sourceDocument.id),
    sourceSheet: text("source_sheet"),
    sourceRow: integer("source_row"),
    sourcePage: integer("source_page"),
    createdAt: createdAt(),
  },
  (t) => [
    unique("party_key_unique").on(t.key),
    check(
      "party_has_abbreviation_or_name",
      sql`${t.abbreviation} is not null or ${t.nameEn} is not null`,
    ),
  ],
);

export const candidate = pgTable("candidate", {
  id: uuid("id").primaryKey().defaultRandom(),
  nameEn: text("name_en"),
  nameTa: text("name_ta"),
  nameKey: text("name_key").generatedAlwaysAs(
    nameKey(sql`coalesce(name_en, '') || coalesce(name_ta, '')`),
  ),
  createdAt: createdAt(),
});

export const candidacy = pgTable(
  "candidacy",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    electionId: text("election_id")
      .notNull()
      .references(() => election.id),
    constituencyId: uuid("constituency_id")
      .notNull()
      .references(() => constituency.id),
    candidateId: uuid("candidate_id")
      .notNull()
      .references(() => candidate.id),
    partyId: uuid("party_id").references(() => party.id),
    status: text("status", { enum: ["contesting", "result"] }).notNull(),
    sex: text("sex"),
    age: integer("age"),
    category: text("category"),
    symbol: text("symbol"),
    generalVotes: integer("general_votes"),
    postalVotes: integer("postal_votes"),
    totalVotes: integer("total_votes"),
    rank: integer("rank"),
    isWinner: boolean("is_winner").notNull().default(false),
    sourceDocumentId: uuid("source_document_id")
      .notNull()
      .references(() => sourceDocument.id),
    sourceSheet: text("source_sheet"),
    sourceRow: integer("source_row"),
    sourcePage: integer("source_page"),
    createdAt: createdAt(),
  },
  (t) => [
    index("candidacy_constituency_idx").on(t.constituencyId),
    index("candidacy_candidate_idx").on(t.candidateId),
    check(
      "candidacy_result_has_votes",
      sql`${t.status} <> 'result' or ${t.totalVotes} is not null`,
    ),
  ],
);

export const assemblySegment = pgTable(
  "assembly_segment",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    constituencyId: uuid("constituency_id")
      .notNull()
      .references(() => constituency.id, { onDelete: "cascade" }),
    acNumber: integer("ac_number").notNull(),
    acNameEn: text("ac_name_en").notNull(),
    electors: integer("electors"),
    notaVotes: integer("nota_votes"),
    sourceDocumentId: uuid("source_document_id")
      .notNull()
      .references(() => sourceDocument.id),
    sourceSheet: text("source_sheet"),
    sourceRow: integer("source_row").notNull(),
    sourcePage: integer("source_page"),
    createdAt: createdAt(),
  },
  (t) => [unique("assembly_segment_seat_unique").on(t.constituencyId, t.acNumber)],
);

export const assemblySegmentVote = pgTable(
  "assembly_segment_vote",
  {
    segmentId: uuid("segment_id")
      .notNull()
      .references(() => assemblySegment.id, { onDelete: "cascade" }),
    sourceRow: integer("source_row").notNull(),
    candidacyId: uuid("candidacy_id").references(() => candidacy.id, { onDelete: "cascade" }),
    candidateNameEn: text("candidate_name_en").notNull(),
    evmVotes: integer("evm_votes").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.segmentId, t.sourceRow] }),
    index("assembly_segment_vote_candidacy_idx").on(t.candidacyId),
  ],
);

export const assemblyVacancy = pgTable(
  "assembly_vacancy",
  {
    termElectionId: text("term_election_id")
      .notNull()
      .references(() => election.id),
    constituencyNumber: integer("constituency_number").notNull(),
    memberEn: text("member_en").notNull(),
    reason: text("reason", { enum: ["resigned", "died", "disqualified", "other"] }).notNull(),
    checkedAt: timestamp("checked_at", { withTimezone: true }).notNull(),
    sourceDocumentId: uuid("source_document_id")
      .notNull()
      .references(() => sourceDocument.id),
  },
  (t) => [primaryKey({ columns: [t.termElectionId, t.constituencyNumber] })],
);

export const parliamentMember = pgTable(
  "parliament_member",
  {
    stateCode: text("state_code").notNull(),
    lokSabha: integer("lok_sabha").notNull(),
    memberNumber: integer("member_number").notNull(),
    constituencyNumber: integer("constituency_number").notNull(),
    nameEn: text("name_en").notNull(),
    partyAbbreviation: text("party_abbreviation").notNull(),
    status: text("status").notNull(),
    isElectionWinner: boolean("is_election_winner").notNull(),
    checkedAt: timestamp("checked_at", { withTimezone: true }).notNull(),
    sourceDocumentId: uuid("source_document_id")
      .notNull()
      .references(() => sourceDocument.id),
  },
  (t) => [primaryKey({ columns: [t.stateCode, t.lokSabha, t.memberNumber] })],
);

export const affidavit = pgTable(
  "affidavit",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    candidacyId: uuid("candidacy_id")
      .notNull()
      .references(() => candidacy.id, { onDelete: "cascade" }),
    sourceDocumentId: uuid("source_document_id")
      .notNull()
      .references(() => sourceDocument.id),
    portalAffidavitId: text("portal_affidavit_id"),
    assetsRupees: bigint("assets_rupees", { mode: "number" }),
    assetsPage: integer("assets_page"),
    liabilitiesRupees: bigint("liabilities_rupees", { mode: "number" }),
    liabilitiesPage: integer("liabilities_page"),
    education: text("education"),
    educationPage: integer("education_page"),
    criminalCasesStatus: text("criminal_cases_status", {
      enum: ["unread", "none_declared", "declared"],
    })
      .notNull()
      .default("unread"),
    criminalCasesPage: integer("criminal_cases_page"),
    details: jsonb("details").$type<AffidavitDetails>(),
    origin: text("origin", { enum: ["parser", "staff", "model"] })
      .notNull()
      .default("parser"),
    reviewStatus: text("review_status", { enum: ["unreviewed", "verified"] })
      .notNull()
      .default("unreviewed"),
    createdAt: createdAt(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique("affidavit_candidacy_unique").on(t.candidacyId),
    check(
      "affidavit_cases_page",
      sql`${t.criminalCasesStatus} <> 'none_declared' or ${t.criminalCasesPage} is not null`,
    ),
  ],
);

export const affidavitCriminalCase = pgTable(
  "affidavit_criminal_case",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    affidavitId: uuid("affidavit_id")
      .notNull()
      .references(() => affidavit.id, { onDelete: "cascade" }),
    description: text("description").notNull(),
    status: text("status", { enum: ["pending", "convicted"] }).notNull(),
    page: integer("page").notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("affidavit_criminal_case_affidavit_idx").on(t.affidavitId)],
);

export const PHOTO_SOURCES = ["candidate_grant", "tnla", "commons", "pib", "eci"] as const;
export type PhotoSourceKind = (typeof PHOTO_SOURCES)[number];

export const candidatePhoto = pgTable(
  "candidate_photo",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    candidacyId: uuid("candidacy_id")
      .notNull()
      .references(() => candidacy.id, { onDelete: "cascade" }),
    source: text("source", { enum: PHOTO_SOURCES }).notNull(),
    sourcePageUrl: text("source_page_url").notNull(),
    fileUrl: text("file_url").notNull(),
    retrievedAt: timestamp("retrieved_at", { withTimezone: true }).notNull(),
    mediaType: text("media_type").notNull(),
    sha256: text("sha256").notNull(),
    byteSize: integer("byte_size").notNull(),
    width: integer("width").notNull(),
    height: integer("height").notNull(),
    storageKey: text("storage_key").notNull(),
    licenceCode: text("licence_code").notNull(),
    licenceUrl: text("licence_url"),
    authorText: text("author_text"),
    creditText: text("credit_text").notNull(),
    attributionRequired: boolean("attribution_required").notNull(),
    shareAlike: boolean("share_alike").notNull().default(false),
    modified: boolean("modified").notNull().default(false),
    commercialOk: text("commercial_ok", { enum: ["yes", "no", "unknown"] }).notNull(),
    reviewStatus: text("review_status", { enum: ["auto", "reviewed", "rejected"] })
      .notNull()
      .default("auto"),
    permissionDocRef: text("permission_doc_ref"),
    takedownStatus: text("takedown_status", { enum: ["none", "hidden", "removed"] })
      .notNull()
      .default("none"),
    createdAt: createdAt(),
  },
  (t) => [
    unique("candidate_photo_candidacy_source_unique").on(t.candidacyId, t.source),
    index("candidate_photo_candidacy_idx").on(t.candidacyId),
  ],
);

export const photoReport = pgTable(
  "photo_report",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    candidatePhotoId: uuid("candidate_photo_id").references(() => candidatePhoto.id, {
      onDelete: "set null",
    }),
    photoSha256: text("photo_sha256").notNull(),
    reporterRole: text("reporter_role", {
      enum: ["candidate", "agent", "photographer", "other"],
    }).notNull(),
    reason: text("reason", {
      enum: ["copyright", "wrong_person", "out_of_date", "privacy", "other"],
    }).notNull(),
    details: text("details").notNull(),
    contact: text("contact"),
    status: text("status", { enum: ["open", "upheld", "rejected"] })
      .notNull()
      .default("open"),
    createdAt: createdAt(),
  },
  (t) => [
    index("photo_report_photo_idx").on(t.candidatePhotoId),
    index("photo_report_sha256_idx").on(t.photoSha256),
  ],
);

export const eciAffidavitEntry = pgTable("eci_affidavit_entry", {
  candidacyId: uuid("candidacy_id")
    .primaryKey()
    .references(() => candidacy.id, { onDelete: "cascade" }),
  profileUrl: text("profile_url").notNull(),
  photoUrl: text("photo_url"),
  listedName: text("listed_name").notNull(),
  listedParty: text("listed_party").notNull(),
  listedConstituency: text("listed_constituency").notNull(),
  checkedAt: timestamp("checked_at", { withTimezone: true }).notNull(),
  createdAt: createdAt(),
});

export const outbox = pgTable(
  "outbox",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    topic: text("topic").notNull(),
    payload: jsonb("payload").notNull(),
    availableAt: timestamp("available_at", { withTimezone: true }).notNull().defaultNow(),
    attempts: integer("attempts").notNull().default(0),
    lastError: text("last_error"),
    processedAt: timestamp("processed_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    index("outbox_pending_idx")
      .on(t.availableAt)
      .where(sql`${t.processedAt} is null`),
  ],
);

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  token: text("token").notNull().unique(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
  scope: text("scope"),
  password: text("password"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
