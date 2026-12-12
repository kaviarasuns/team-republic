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
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

/**
 * One file exactly as we fetched it. Every stored figure points at a row here,
 * plus the sheet/row or page inside the file where the figure is printed.
 */
export const sourceDocument = pgTable(
  "source_document",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    publisher: text("publisher").notNull(),
    title: text("title").notNull(),
    /** Public page a reader can open to find this file. */
    landingUrl: text("landing_url").notNull(),
    /** Direct URL the bytes were downloaded from. */
    downloadUrl: text("download_url").notNull(),
    fileName: text("file_name").notNull(),
    mediaType: text("media_type").notNull(),
    sha256: text("sha256").notNull(),
    byteSize: integer("byte_size").notNull(),
    /** Key of the archived copy in object storage. */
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
    /** Stable slug, e.g. `tn-ae-2021`. */
    id: text("id").primaryKey(),
    kind: text("kind", { enum: ["general", "bye"] }).notNull(),
    stateCode: text("state_code").notNull(),
    year: integer("year").notNull(),
    /**
     * For a bye-election: the general election whose Assembly term it falls
     * in. Its winner replaces that election's winner for the same AC number
     * as the sitting member. Null for a general election.
     */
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

/** A delimitation order. Empty until we hold the order document itself. */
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

/**
 * A constituency as printed in one election's report. The same seat in two
 * elections is two rows; v1 never joins them.
 */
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
    /** Votes for None of the Above, as printed. */
    notaVotes: integer("nota_votes"),
    sourceDocumentId: uuid("source_document_id")
      .notNull()
      .references(() => sourceDocument.id),
    sourceSheet: text("source_sheet"),
    sourceRow: integer("source_row"),
    /** 1-based page in a PDF source; null for a spreadsheet. */
    sourcePage: integer("source_page"),
    createdAt: createdAt(),
  },
  (t) => [unique("constituency_election_number_unique").on(t.electionId, t.number)],
);

/**
 * Predecessor/successor links across delimitations. Never populated in v1:
 * there is no commercial-safe lineage source yet, and links must not be guessed.
 */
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

/**
 * A party, shared across elections and identified by `key` (see
 * apps/api/src/ingest/party-identity.ts): `abbr:<ABBREVIATION>` for a party
 * an ECI parties list abbreviates, `name:<normalised name>` for a
 * bye-election party none does. ECI has printed one party under two
 * abbreviations and one abbreviation for two parties, so the abbreviation is
 * what is shown, not what identifies the party.
 */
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
    /** 1-based page in a PDF source; null for a spreadsheet. */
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

/** A person as named in one source row. No cross-election identity resolution in v1. */
export const candidate = pgTable("candidate", {
  id: uuid("id").primaryKey().defaultRandom(),
  nameEn: text("name_en"),
  nameTa: text("name_ta"),
  createdAt: createdAt(),
});

/** One candidate standing in one constituency in one election, with the result. */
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
    /** Null for an independent candidate. */
    partyId: uuid("party_id").references(() => party.id),
    status: text("status", { enum: ["contesting", "result"] }).notNull(),
    sex: text("sex"),
    age: integer("age"),
    category: text("category"),
    /**
     * The election symbol as the source prints it ("Rising Sun", "Two leaves").
     * Null when the source prints none (2011 and 2016 reports).
     */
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
    /** 1-based page in a PDF source; null for a spreadsheet. */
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

/**
 * Figures read from one Form 26 affidavit PDF. Each figure keeps its page
 * number. A null figure was not read (scanned PDF, unclear text); the reason
 * is in the importer's report, and staff can enter it with `affidavits:review`.
 */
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
    /** The affidavit's id on the ECI portal, when it came from there. */
    portalAffidavitId: text("portal_affidavit_id"),
    assetsRupees: bigint("assets_rupees", { mode: "number" }),
    assetsPage: integer("assets_page"),
    liabilitiesRupees: bigint("liabilities_rupees", { mode: "number" }),
    liabilitiesPage: integer("liabilities_page"),
    education: text("education"),
    educationPage: integer("education_page"),
    /**
     * `unread`: nobody has read the case sections yet. `none_declared`: the
     * candidate declares no pending case and no conviction (on
     * `criminal_cases_page`). `declared`: the cases are in
     * `affidavit_criminal_case`.
     */
    criminalCasesStatus: text("criminal_cases_status", {
      enum: ["unread", "none_declared", "declared"],
    })
      .notNull()
      .default("unread"),
    criminalCasesPage: integer("criminal_cases_page"),
    /** `parser` rows are replaced by a re-import; `staff` rows never are. */
    origin: text("origin", { enum: ["parser", "staff"] })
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

/** One declared criminal case, with the description as the affidavit writes it. */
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

/** Where a candidate photo came from, in the order the app prefers them. */
export const PHOTO_SOURCES = ["candidate_grant", "tnla", "commons", "pib", "eci"] as const;
export type PhotoSourceKind = (typeof PHOTO_SOURCES)[number];

/**
 * One photo of the candidate in one candidacy, with everything needed to
 * credit it and to decide whether it may be shown (product-doc "Candidate
 * photos"; candidate-photos.md "What to store for each photo").
 */
export const candidatePhoto = pgTable(
  "candidate_photo",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    candidacyId: uuid("candidacy_id")
      .notNull()
      .references(() => candidacy.id, { onDelete: "cascade" }),
    source: text("source", { enum: PHOTO_SOURCES }).notNull(),
    /** The page a reader can open to see the photo where we found it. */
    sourcePageUrl: text("source_page_url").notNull(),
    /** The URL the bytes were downloaded from, or `file:` for a file staff added. */
    fileUrl: text("file_url").notNull(),
    retrievedAt: timestamp("retrieved_at", { withTimezone: true }).notNull(),
    mediaType: text("media_type").notNull(),
    sha256: text("sha256").notNull(),
    byteSize: integer("byte_size").notNull(),
    width: integer("width").notNull(),
    height: integer("height").notNull(),
    /** Key of our resized, metadata-stripped copy in object storage. */
    storageKey: text("storage_key").notNull(),
    /** SPDX-style code: `CC-BY-SA-4.0`, `CC0-1.0`, `permission-letter`, `none`, ... */
    licenceCode: text("licence_code").notNull(),
    licenceUrl: text("licence_url"),
    authorText: text("author_text"),
    /** The credit line printed under the photo. */
    creditText: text("credit_text").notNull(),
    attributionRequired: boolean("attribution_required").notNull(),
    shareAlike: boolean("share_alike").notNull().default(false),
    /** True when our copy is cropped or resized from the original. */
    modified: boolean("modified").notNull().default(false),
    commercialOk: text("commercial_ok", { enum: ["yes", "no", "unknown"] }).notNull(),
    reviewStatus: text("review_status", { enum: ["auto", "reviewed", "rejected"] })
      .notNull()
      .default("auto"),
    /** Link to the signed grant or permission letter, when there is one. */
    permissionDocRef: text("permission_doc_ref"),
    /** `hidden` as soon as anyone reports the photo; staff review afterwards. */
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

/**
 * A "Report this photo" submission. The photo is hidden when the report
 * arrives. The log outlives the photo row: re-ingesting an election replaces
 * its candidacies and photos, so a report also keeps the photo's SHA-256, and
 * the photo importers keep any photo with an open or upheld report hidden.
 */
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

/**
 * The candidate's entry on the ECI affidavit portal, matched to a candidacy.
 * Kept separately from photos: the "View on ECI" link is shown even when the
 * ECI photo itself is not.
 */
export const eciAffidavitEntry = pgTable("eci_affidavit_entry", {
  candidacyId: uuid("candidacy_id")
    .primaryKey()
    .references(() => candidacy.id, { onDelete: "cascade" }),
  /** The candidate's profile page. ECI issues encrypted tokens; re-checked on every crawl. */
  profileUrl: text("profile_url").notNull(),
  photoUrl: text("photo_url"),
  listedName: text("listed_name").notNull(),
  listedParty: text("listed_party").notNull(),
  listedConstituency: text("listed_constituency").notNull(),
  checkedAt: timestamp("checked_at", { withTimezone: true }).notNull(),
  createdAt: createdAt(),
});

/** Transactional outbox. Workers claim rows with `FOR UPDATE SKIP LOCKED`. */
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

// Better Auth core tables (user, session, account, verification).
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
