import { Schema } from "effect";

export const ElectionId = Schema.String.pipe(Schema.brand("ElectionId"));
export type ElectionId = typeof ElectionId.Type;

export const ConstituencyId = Schema.String.pipe(Schema.brand("ConstituencyId"));
export type ConstituencyId = typeof ConstituencyId.Type;

export const CandidateId = Schema.String.pipe(Schema.brand("CandidateId"));
export type CandidateId = typeof CandidateId.Type;

export const PartyId = Schema.String.pipe(Schema.brand("PartyId"));
export type PartyId = typeof PartyId.Type;

export const SourceDocumentId = Schema.String.pipe(Schema.brand("SourceDocumentId"));
export type SourceDocumentId = typeof SourceDocumentId.Type;

export const PhotoId = Schema.String.pipe(Schema.brand("PhotoId"));
export type PhotoId = typeof PhotoId.Type;

/**
 * A name as printed in a government file. A language is null when the file
 * does not contain that form; it is never transliterated or translated.
 */
export const LocalizedName = Schema.Struct({
  en: Schema.NullOr(Schema.String),
  ta: Schema.NullOr(Schema.String),
});
export type LocalizedName = typeof LocalizedName.Type;

/** Points a figure back to the exact file, and the place inside it, it came from. */
export const SourceRef = Schema.Struct({
  sourceDocumentId: SourceDocumentId,
  publisher: Schema.String,
  title: Schema.String,
  url: Schema.String,
  sheet: Schema.NullOr(Schema.String),
  row: Schema.NullOr(Schema.Number),
  page: Schema.NullOr(Schema.Number),
});
export type SourceRef = typeof SourceRef.Type;

export const ElectionKind = Schema.Literals(["general", "bye"]);
export type ElectionKind = typeof ElectionKind.Type;

export const Election = Schema.Struct({
  id: ElectionId,
  kind: ElectionKind,
  year: Schema.Number,
  name: LocalizedName,
});
export type Election = typeof Election.Type;

export const Reservation = Schema.Literals(["GEN", "SC", "ST"]);
export type Reservation = typeof Reservation.Type;

export const ConstituencySummary = Schema.Struct({
  id: ConstituencyId,
  number: Schema.Number,
  name: LocalizedName,
  reservation: Schema.NullOr(Reservation),
  district: Schema.NullOr(LocalizedName),
});
export type ConstituencySummary = typeof ConstituencySummary.Type;

export const Party = Schema.Struct({
  id: PartyId,
  /**
   * As an ECI parties list prints it. Null when the only source is a
   * bye-election report, which prints the full name alone.
   */
  abbreviation: Schema.NullOr(Schema.String),
  name: LocalizedName,
});
export type Party = typeof Party.Type;

/** Where a candidate photo came from, in the order the app prefers them. */
export const PhotoSource = Schema.Literals(["candidate_grant", "tnla", "commons", "pib", "eci"]);
export type PhotoSource = typeof PhotoSource.Type;

/** The URL path the API serves photo bytes under; append the photo id. */
export const PHOTO_PATH_PREFIX = "/api/photos/";

/**
 * A candidate photo the app may show, with the credit that must be printed
 * beside it. Only photos that pass the API's display rules are ever sent.
 */
export const CandidatePhoto = Schema.Struct({
  id: PhotoId,
  /** Path on the API origin, e.g. `/api/photos/<id>`. */
  path: Schema.String,
  width: Schema.Number,
  height: Schema.Number,
  source: PhotoSource,
  /** The credit line printed under the photo. */
  credit: Schema.String,
  /** The page where the photo was found, for the credit link. */
  sourcePageUrl: Schema.String,
  licence: Schema.Struct({ code: Schema.String, url: Schema.NullOr(Schema.String) }),
});
export type CandidatePhoto = typeof CandidatePhoto.Type;

export const ResultRow = Schema.Struct({
  candidateId: CandidateId,
  name: LocalizedName,
  /** Null for an independent candidate. */
  party: Schema.NullOr(Party),
  generalVotes: Schema.NullOr(Schema.Number),
  postalVotes: Schema.NullOr(Schema.Number),
  totalVotes: Schema.Number,
  /** Percent of all votes recorded for this constituency in the file, NOTA included. */
  voteShare: Schema.Number,
  rank: Schema.Number,
  isWinner: Schema.Boolean,
  source: SourceRef,
  /**
   * Null for every row when any candidate in the constituency has no photo
   * that may be shown: a list shows photos for all candidates or for none.
   */
  photo: Schema.NullOr(CandidatePhoto),
});
export type ResultRow = typeof ResultRow.Type;

/**
 * A later bye-election for the same seat in the same Assembly term. Its winner
 * replaces the winner shown above as the sitting member.
 */
export const LaterByeElection = Schema.Struct({
  election: Election,
  /** The bye-election's own constituency row, for its full result. */
  constituencyId: ConstituencyId,
  /** Null when the report records no winner. */
  winner: Schema.NullOr(
    Schema.Struct({
      candidateId: CandidateId,
      name: LocalizedName,
      /** Null for an independent candidate. */
      party: Schema.NullOr(Party),
    }),
  ),
});
export type LaterByeElection = typeof LaterByeElection.Type;

export const ConstituencyResult = Schema.Struct({
  election: Election,
  constituency: ConstituencySummary,
  candidates: Schema.Array(ResultRow),
  notaVotes: Schema.NullOr(Schema.Number),
  totalVotes: Schema.Number,
  /** Winner's votes minus the runner-up's votes. Null when there is no runner-up. */
  margin: Schema.NullOr(Schema.Number),
  /**
   * Where the constituency's own line (NOTA) is printed. Total and margin are
   * computed from the candidate rows of this same document.
   */
  source: SourceRef,
  /**
   * Bye-elections held later for the same seat (same AC number) before the
   * next general election, oldest first. The last winner is the sitting
   * member; with none, the winner above is.
   */
  laterByeElections: Schema.Array(LaterByeElection),
});
export type ConstituencyResult = typeof ConstituencyResult.Type;

/** Every stored election, newest year first. */
export const ElectionList = Schema.Struct({
  elections: Schema.Array(Election),
});
export type ElectionList = typeof ElectionList.Type;

export const ConstituencyList = Schema.Struct({
  election: Election,
  constituencies: Schema.Array(ConstituencySummary),
});
export type ConstituencyList = typeof ConstituencyList.Type;

/** One constituency on the election map: who won and by how much. */
export const ConstituencyOutcome = Schema.Struct({
  constituency: ConstituencySummary,
  /** Null when the file records no winner for the constituency. */
  winner: Schema.NullOr(
    Schema.Struct({
      candidateId: CandidateId,
      name: LocalizedName,
      /** Null for an independent candidate. */
      party: Schema.NullOr(Party),
      /**
       * The election symbol as ECI prints it ("Rising Sun", "Two leaves").
       * Null when the report prints none (2011 and 2016).
       */
      symbol: Schema.NullOr(Schema.String),
      totalVotes: Schema.Number,
      /** Percent of all votes recorded for the constituency, NOTA included. */
      voteShare: Schema.Number,
    }),
  ),
  /** Every vote line in the file for the constituency, NOTA included. */
  totalVotes: Schema.Number,
  /** Winner's votes minus the runner-up's votes. Null when there is no runner-up. */
  margin: Schema.NullOr(Schema.Number),
  /** The margin as a percent of totalVotes. Null when margin is null. */
  marginShare: Schema.NullOr(Schema.Number),
});
export type ConstituencyOutcome = typeof ConstituencyOutcome.Type;

export const PartySeats = Schema.Struct({
  party: Party,
  seats: Schema.Number,
});
export type PartySeats = typeof PartySeats.Type;

export const ElectionMap = Schema.Struct({
  election: Election,
  /** In constituency-number order. */
  constituencies: Schema.Array(ConstituencyOutcome),
  /**
   * Seats each party won across every stored general election, most first.
   * It does not change with the election shown, so a client can give a party
   * the same map colour in every year.
   */
  partySeatTotals: Schema.Array(PartySeats),
});
export type ElectionMap = typeof ElectionMap.Type;

export const Money = Schema.Struct({
  /**
   * Whole rupees as declared in the affidavit: the form's own total lines
   * summed over the candidate, spouse, HUF and dependants. Assets are the
   * movable "Gross Total value" plus the immovable "Total current market value".
   */
  rupees: Schema.Number,
  source: SourceRef,
});

export const CriminalCase = Schema.Struct({
  description: Schema.String,
  status: Schema.Literals(["pending", "convicted"]),
  source: SourceRef,
});

/**
 * What the affidavit says about criminal cases. `not_read` means nobody has
 * read those pages yet, which says nothing about the candidate: the reader
 * should open the PDF. It is never shown as "no cases".
 */
export const CriminalCases = Schema.Union([
  Schema.Struct({ status: Schema.Literal("not_read") }),
  /** The candidate declares no pending case and no conviction, on `source.page`. */
  Schema.Struct({ status: Schema.Literal("none_declared"), source: SourceRef }),
  /** Every declared case, as the affidavit writes it. */
  Schema.Struct({ status: Schema.Literal("declared"), cases: Schema.Array(CriminalCase) }),
]);
export type CriminalCases = typeof CriminalCases.Type;

export const Affidavit = Schema.Union([
  Schema.Struct({ status: Schema.Literal("not_available") }),
  Schema.Struct({
    status: Schema.Literal("available"),
    /** A null figure has not been read from the PDF yet. */
    assets: Schema.NullOr(Money),
    liabilities: Schema.NullOr(Money),
    education: Schema.NullOr(Schema.Struct({ declared: Schema.String, source: SourceRef })),
    criminalCases: CriminalCases,
    /** False until staff have checked the figures against the PDF. */
    reviewed: Schema.Boolean,
    /** The affidavit PDF itself; `url` opens ECI's copy. */
    document: SourceRef,
  }),
]);
export type Affidavit = typeof Affidavit.Type;

export const Candidacy = Schema.Struct({
  election: Election,
  constituency: ConstituencySummary,
  party: Schema.NullOr(Party),
  totalVotes: Schema.Number,
  voteShare: Schema.Number,
  rank: Schema.Number,
  isWinner: Schema.Boolean,
  sex: Schema.NullOr(Schema.String),
  age: Schema.NullOr(Schema.Number),
  category: Schema.NullOr(Schema.String),
  source: SourceRef,
  affidavit: Affidavit,
  /** This candidacy's photo, shown on the profile whatever the rest of the list has. */
  photo: Schema.NullOr(CandidatePhoto),
  /** The candidate's page on the ECI affidavit portal, when we matched one. */
  eciProfileUrl: Schema.NullOr(Schema.String),
});
export type Candidacy = typeof Candidacy.Type;

export const CandidateProfile = Schema.Struct({
  id: CandidateId,
  name: LocalizedName,
  candidacies: Schema.Array(Candidacy),
});
export type CandidateProfile = typeof CandidateProfile.Type;

export const PhotoReporterRole = Schema.Literals(["candidate", "agent", "photographer", "other"]);
export type PhotoReporterRole = typeof PhotoReporterRole.Type;

export const PhotoReportReason = Schema.Literals([
  "copyright",
  "wrong_person",
  "out_of_date",
  "privacy",
  "other",
]);
export type PhotoReportReason = typeof PhotoReportReason.Type;

/** One credited photo on the attributions page. */
export const PhotoCredit = Schema.Struct({
  photoId: PhotoId,
  candidateId: CandidateId,
  candidateName: LocalizedName,
  electionYear: Schema.Number,
  source: PhotoSource,
  credit: Schema.String,
  sourcePageUrl: Schema.String,
  licence: Schema.Struct({ code: Schema.String, url: Schema.NullOr(Schema.String) }),
});
export type PhotoCredit = typeof PhotoCredit.Type;

export const PhotoCredits = Schema.Struct({
  /** Every shown photo except ECI ones, which share one credit. Newest election first. */
  credits: Schema.Array(PhotoCredit),
  /** How many shown photos came from the ECI affidavit portal. */
  eciPhotoCount: Schema.Number,
});
export type PhotoCredits = typeof PhotoCredits.Type;
