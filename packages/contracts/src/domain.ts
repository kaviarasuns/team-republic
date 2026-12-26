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

export const LocalizedName = Schema.Struct({
  en: Schema.NullOr(Schema.String),
  ta: Schema.NullOr(Schema.String),
});
export type LocalizedName = typeof LocalizedName.Type;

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

export const House = Schema.Literals(["assembly", "lok_sabha"]);
export type House = typeof House.Type;

export const Election = Schema.Struct({
  id: ElectionId,
  house: House,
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
  abbreviation: Schema.NullOr(Schema.String),
  name: LocalizedName,
});
export type Party = typeof Party.Type;

export const PhotoSource = Schema.Literals(["candidate_grant", "tnla", "commons", "pib", "eci"]);
export type PhotoSource = typeof PhotoSource.Type;

export const PHOTO_PATH_PREFIX = "/api/photos/";

export const CandidatePhoto = Schema.Struct({
  id: PhotoId,
  path: Schema.String,
  width: Schema.Number,
  height: Schema.Number,
  source: PhotoSource,
  credit: Schema.String,
  sourcePageUrl: Schema.String,
  licence: Schema.Struct({ code: Schema.String, url: Schema.NullOr(Schema.String) }),
});
export type CandidatePhoto = typeof CandidatePhoto.Type;

export const Money = Schema.Struct({
  rupees: Schema.Number,
  source: SourceRef,
});
export type Money = typeof Money.Type;

export const DeclaredTotals = Schema.Struct({
  assets: Schema.NullOr(Money),
  liabilities: Schema.NullOr(Money),
  reviewed: Schema.Boolean,
  document: SourceRef,
});
export type DeclaredTotals = typeof DeclaredTotals.Type;

export const ResultRow = Schema.Struct({
  candidateId: CandidateId,
  name: LocalizedName,
  party: Schema.NullOr(Party),
  generalVotes: Schema.NullOr(Schema.Number),
  postalVotes: Schema.NullOr(Schema.Number),
  totalVotes: Schema.Number,
  voteShare: Schema.Number,
  rank: Schema.Number,
  isWinner: Schema.Boolean,
  source: SourceRef,
  photo: Schema.NullOr(CandidatePhoto),
  declared: Schema.NullOr(DeclaredTotals),
});
export type ResultRow = typeof ResultRow.Type;

export const LaterByeElection = Schema.Struct({
  election: Election,
  constituencyId: ConstituencyId,
  winner: Schema.NullOr(
    Schema.Struct({
      candidateId: CandidateId,
      name: LocalizedName,
      party: Schema.NullOr(Party),
    }),
  ),
});
export type LaterByeElection = typeof LaterByeElection.Type;

export const MemberListCheck = Schema.Struct({
  checkedAt: Schema.String,
  source: SourceRef,
});
export type MemberListCheck = typeof MemberListCheck.Type;

export const SeatVacancy = Schema.Struct({
  member: Schema.String,
  reason: Schema.Literals(["resigned", "died", "disqualified", "other"]),
  check: MemberListCheck,
});
export type SeatVacancy = typeof SeatVacancy.Type;

export const ConstituencyResult = Schema.Struct({
  election: Election,
  constituency: ConstituencySummary,
  candidates: Schema.Array(ResultRow),
  notaVotes: Schema.NullOr(Schema.Number),
  totalVotes: Schema.Number,
  margin: Schema.NullOr(Schema.Number),
  source: SourceRef,
  laterByeElections: Schema.Array(LaterByeElection),
  vacancy: Schema.NullOr(SeatVacancy),
});
export type ConstituencyResult = typeof ConstituencyResult.Type;

export const SeatHolder = Schema.Union([
  Schema.Struct({
    status: Schema.Literal("sitting"),
    name: LocalizedName,
    party: Schema.NullOr(Schema.String),
    electedIn: Schema.NullOr(Schema.Number),
    candidateId: Schema.NullOr(CandidateId),
    photo: Schema.NullOr(CandidatePhoto),
  }),
  Schema.Struct({ status: Schema.Literal("vacant") }),
  Schema.Struct({ status: Schema.Literal("not_checked") }),
]);
export type SeatHolder = typeof SeatHolder.Type;

export const MpSeat = Schema.Struct({
  constituency: ConstituencySummary,
  mp: SeatHolder,
});
export type MpSeat = typeof MpSeat.Type;

export const MpList = Schema.Struct({
  election: Election,
  seats: Schema.Array(MpSeat),
  check: Schema.NullOr(MemberListCheck),
});
export type MpList = typeof MpList.Type;

export const AssemblySeatMp = Schema.Struct({
  seat: Schema.NullOr(MpSeat),
});
export type AssemblySeatMp = typeof AssemblySeatMp.Type;

export const SegmentCandidate = Schema.Struct({
  candidateId: Schema.NullOr(CandidateId),
  name: LocalizedName,
  party: Schema.NullOr(Party),
  votes: Schema.Number,
});
export type SegmentCandidate = typeof SegmentCandidate.Type;

export const AssemblySegment = Schema.Struct({
  number: Schema.Number,
  name: LocalizedName,
  constituencyId: Schema.NullOr(ConstituencyId),
  leader: SegmentCandidate,
  runnerUp: SegmentCandidate,
  source: SourceRef,
});
export type AssemblySegment = typeof AssemblySegment.Type;

export const SeatWinner = Schema.Struct({
  election: Election,
  constituencyId: ConstituencyId,
  winner: Schema.Struct({
    candidateId: CandidateId,
    name: LocalizedName,
    party: Schema.NullOr(Party),
  }),
});
export type SeatWinner = typeof SeatWinner.Type;

export const PastSeatResult = Schema.Struct({
  election: Election,
  result: Schema.NullOr(
    Schema.Struct({
      constituencyId: ConstituencyId,
      winner: Schema.NullOr(SeatWinner.fields.winner),
      margin: Schema.NullOr(Schema.Number),
    }),
  ),
});
export type PastSeatResult = typeof PastSeatResult.Type;

export const AssemblySeatHistory = Schema.Struct({
  elections: Schema.Array(PastSeatResult),
  byeElectionsSince: Schema.Number,
});
export type AssemblySeatHistory = typeof AssemblySeatHistory.Type;

export const FoundCandidate = Schema.Struct({
  candidateId: CandidateId,
  name: LocalizedName,
  party: Schema.NullOr(Party),
  isWinner: Schema.Boolean,
  election: Election,
  constituency: ConstituencySummary,
});
export type FoundCandidate = typeof FoundCandidate.Type;

export const CandidateSearch = Schema.Struct({
  total: Schema.Number,
  candidates: Schema.Array(FoundCandidate),
});
export type CandidateSearch = typeof CandidateSearch.Type;

export const UnpublishedByeElection = Schema.Struct({
  termElectionId: ElectionId,
  constituencyNumber: Schema.Number,
  member: Schema.String,
  sourceUrl: Schema.String,
});
export type UnpublishedByeElection = typeof UnpublishedByeElection.Type;

export const LokSabhaSeat = Schema.Struct({
  result: ConstituencyResult,
  generalElectionId: ElectionId,
  unpublishedByeElection: Schema.NullOr(UnpublishedByeElection),
  mp: Schema.NullOr(SeatHolder),
  todaysSeatId: Schema.NullOr(ConstituencyId),
  otherElections: Schema.Array(SeatWinner),
  check: Schema.NullOr(MemberListCheck),
  segments: Schema.Array(AssemblySegment),
});
export type LokSabhaSeat = typeof LokSabhaSeat.Type;

export const ElectionList = Schema.Struct({
  elections: Schema.Array(Election),
});
export type ElectionList = typeof ElectionList.Type;

export const PartySeats = Schema.Struct({
  party: Party,
  seats: Schema.Number,
});
export type PartySeats = typeof PartySeats.Type;

export const LokSabhaByeElection = Schema.Struct({
  ...SeatWinner.fields,
  termElectionId: ElectionId,
  constituency: ConstituencySummary,
});
export type LokSabhaByeElection = typeof LokSabhaByeElection.Type;

export const LokSabhaElectionList = Schema.Struct({
  elections: Schema.Array(Election),
  currentElectionId: Schema.NullOr(ElectionId),
  partySeatTotals: Schema.Array(PartySeats),
  byeElections: Schema.Array(LokSabhaByeElection),
  unpublishedByeElections: Schema.Array(UnpublishedByeElection),
});
export type LokSabhaElectionList = typeof LokSabhaElectionList.Type;

export const ConstituencyList = Schema.Struct({
  election: Election,
  constituencies: Schema.Array(ConstituencySummary),
});
export type ConstituencyList = typeof ConstituencyList.Type;

export const ConstituencyOutcome = Schema.Struct({
  constituency: ConstituencySummary,
  winner: Schema.NullOr(
    Schema.Struct({
      candidateId: CandidateId,
      name: LocalizedName,
      party: Schema.NullOr(Party),
      symbol: Schema.NullOr(Schema.String),
      totalVotes: Schema.Number,
      voteShare: Schema.Number,
    }),
  ),
  totalVotes: Schema.Number,
  margin: Schema.NullOr(Schema.Number),
  marginShare: Schema.NullOr(Schema.Number),
  isVacant: Schema.Boolean,
});
export type ConstituencyOutcome = typeof ConstituencyOutcome.Type;

export const ElectionMap = Schema.Struct({
  election: Election,
  constituencies: Schema.Array(ConstituencyOutcome),
  partySeatTotals: Schema.Array(PartySeats),
});
export type ElectionMap = typeof ElectionMap.Type;

export const PartySeatResult = Schema.Union([
  Schema.Struct({
    status: Schema.Literal("contested"),
    votes: Schema.Number,
    voteShare: Schema.Number,
  }),
  Schema.Struct({ status: Schema.Literal("not_contested") }),
  Schema.Struct({ status: Schema.Literal("no_result") }),
]);
export type PartySeatResult = typeof PartySeatResult.Type;

export const SeatVoteShareChange = Schema.Struct({
  constituency: ConstituencySummary,
  current: PartySeatResult,
  previous: PartySeatResult,
  change: Schema.NullOr(Schema.Number),
});
export type SeatVoteShareChange = typeof SeatVoteShareChange.Type;

export const VoteShareChange = Schema.Struct({
  election: Election,
  comparison: Schema.NullOr(
    Schema.Struct({
      previousElection: Election,
      party: Party,
      parties: Schema.Array(Party),
      seats: Schema.Array(SeatVoteShareChange),
    }),
  ),
});
export type VoteShareChange = typeof VoteShareChange.Type;

export const PartySymbol = Schema.Struct({
  name: Schema.String,
  year: Schema.Number,
});
export type PartySymbol = typeof PartySymbol.Type;

export const PartyHouseTally = Schema.Struct({
  house: House,
  elections: Schema.Number,
  firstYear: Schema.Number,
  lastYear: Schema.Number,
  seatsContested: Schema.Number,
  seatsWon: Schema.Number,
});
export type PartyHouseTally = typeof PartyHouseTally.Type;

export const PartyListing = Schema.Struct({
  party: Party,
  otherAbbreviations: Schema.Array(Schema.String),
  symbol: Schema.NullOr(PartySymbol),
  tallies: Schema.Array(PartyHouseTally),
});
export type PartyListing = typeof PartyListing.Type;

export const PartyList = Schema.Struct({
  parties: Schema.Array(PartyListing),
});
export type PartyList = typeof PartyList.Type;

export const PartyElectionResult = Schema.Struct({
  election: Election,
  source: SourceRef,
  seatsInReport: Schema.Number,
  result: Schema.NullOr(
    Schema.Struct({
      seatsContested: Schema.Number,
      seatsWon: Schema.Number,
      votes: Schema.Number,
      voteShare: Schema.Number,
      contestedVoteShare: Schema.Number,
    }),
  ),
});
export type PartyElectionResult = typeof PartyElectionResult.Type;

export const PartySeat = Schema.Struct({
  constituency: ConstituencySummary,
  candidateId: CandidateId,
  candidateName: LocalizedName,
  votes: Schema.Number,
  voteShare: Schema.Number,
  isWinner: Schema.Boolean,
});
export type PartySeat = typeof PartySeat.Type;

export const PartyByeElection = Schema.Struct({
  ...PartySeat.fields,
  election: Election,
});
export type PartyByeElection = typeof PartyByeElection.Type;

export const PartyRepeatWin = Schema.Struct({
  house: House,
  constituency: ConstituencySummary,
  years: Schema.Array(Schema.Number),
});
export type PartyRepeatWin = typeof PartyRepeatWin.Type;

export const PartyRecord = Schema.Struct({
  ...PartyListing.fields,
  elections: Schema.Array(PartyElectionResult),
  repeatWins: Schema.Array(PartyRepeatWin),
  byeElections: Schema.Array(PartyByeElection),
});
export type PartyRecord = typeof PartyRecord.Type;

export const PartyElectionSeats = Schema.Struct({
  election: Election,
  seats: Schema.Array(PartySeat),
});
export type PartyElectionSeats = typeof PartyElectionSeats.Type;

export const Turnout = Schema.Struct({
  electors: Schema.Number,
  votes: Schema.Number,
  percent: Schema.Number,
  seats: Schema.Number,
});
export type Turnout = typeof Turnout.Type;

export const SeatsWon = Schema.Struct({
  party: Schema.NullOr(Party),
  seats: Schema.Number,
});
export type SeatsWon = typeof SeatsWon.Type;

export const ElectionOverview = Schema.Struct({
  election: Election,
  houseSeats: Schema.Number,
  seatsWithResult: Schema.Number,
  seatsWon: Schema.Array(SeatsWon),
  turnout: Schema.NullOr(Turnout),
});
export type ElectionOverview = typeof ElectionOverview.Type;

export const ElectionOverviewList = Schema.Struct({
  elections: Schema.Array(ElectionOverview),
});
export type ElectionOverviewList = typeof ElectionOverviewList.Type;

export const PartyPerformance = Schema.Struct({
  party: Schema.NullOr(Party),
  candidates: Schema.Number,
  seatsContested: Schema.Number,
  seatsWon: Schema.Number,
  seatShare: Schema.Number,
  votes: Schema.Number,
  voteShare: Schema.Number,
  change: Schema.NullOr(Schema.Struct({ seatsWon: Schema.Number, voteShare: Schema.Number })),
});
export type PartyPerformance = typeof PartyPerformance.Type;

export const SeatWin = Schema.Struct({
  constituency: ConstituencySummary,
  winner: SeatWinner.fields.winner,
  margin: Schema.Number,
  marginShare: Schema.Number,
});
export type SeatWin = typeof SeatWin.Type;

export const SeatTurnout = Schema.Struct({
  constituency: ConstituencySummary,
  electors: Schema.Number,
  votes: Schema.Number,
  percent: Schema.Number,
});
export type SeatTurnout = typeof SeatTurnout.Type;

export const ByeElectionWinner = Schema.Struct({
  ...SeatWinner.fields,
  constituency: ConstituencySummary,
});
export type ByeElectionWinner = typeof ByeElectionWinner.Type;

export const ElectionSummary = Schema.Struct({
  ...ElectionOverview.fields,
  previousElection: Schema.NullOr(Election),
  nextElection: Schema.NullOr(Election),
  candidates: Schema.Number,
  women: Schema.NullOr(Schema.Struct({ stood: Schema.Number, won: Schema.Number })),
  nota: Schema.NullOr(Schema.Struct({ votes: Schema.Number, voteShare: Schema.Number })),
  isFirstWithNota: Schema.Boolean,
  totalVotes: Schema.Number,
  parties: Schema.Array(PartyPerformance),
  closestWins: Schema.Array(SeatWin),
  largestWins: Schema.Array(SeatWin),
  highestTurnout: Schema.Array(SeatTurnout),
  lowestTurnout: Schema.Array(SeatTurnout),
  byeElections: Schema.Array(ByeElectionWinner),
  byeElectionsSince: Schema.NullOr(Schema.Number),
  unpublishedByeElections: Schema.Array(
    Schema.Struct({ constituency: ConstituencySummary, member: Schema.String }),
  ),
  sources: Schema.Array(SourceRef),
});
export type ElectionSummary = typeof ElectionSummary.Type;

export const DistrictSeat = Schema.Struct({
  number: Schema.Number,
  name: LocalizedName,
  reservation: Reservation,
});
export type DistrictSeat = typeof DistrictSeat.Type;

export const District = Schema.Struct({
  slug: Schema.String,
  name: LocalizedName,
  seats: Schema.Array(DistrictSeat),
});
export type District = typeof District.Type;

export const DistrictList = Schema.Struct({
  districts: Schema.Array(District),
  sources: Schema.Array(SourceRef),
});
export type DistrictList = typeof DistrictList.Type;

export const DistrictResult = Schema.Struct({
  ...SeatWinner.fields,
  number: Schema.Number,
  margin: Schema.NullOr(Schema.Number),
  marginShare: Schema.NullOr(Schema.Number),
});
export type DistrictResult = typeof DistrictResult.Type;

export const DistrictSeatToday = Schema.Struct({
  ...DistrictSeat.fields,
  isVacant: Schema.Boolean,
  lastResult: Schema.NullOr(DistrictResult),
});
export type DistrictSeatToday = typeof DistrictSeatToday.Type;

export const DistrictMpSeat = Schema.Struct({
  ...MpSeat.fields,
  assemblySeats: Schema.Array(Schema.Number),
});
export type DistrictMpSeat = typeof DistrictMpSeat.Type;

export const DistrictElection = Schema.Struct({
  election: Election,
  seatsWithResult: Schema.Number,
  seatsWon: Schema.Array(SeatsWon),
  turnout: Schema.NullOr(Turnout),
  stateTurnout: Schema.NullOr(Turnout),
  closest: Schema.NullOr(DistrictResult),
});
export type DistrictElection = typeof DistrictElection.Type;

export const DistrictPartyShare = Schema.Struct({
  party: Party,
  seatsContested: Schema.Number,
  voteShare: Schema.NullOr(Schema.Number),
  stateVoteShare: Schema.Number,
});
export type DistrictPartyShare = typeof DistrictPartyShare.Type;

export const DistrictRecord = Schema.Struct({
  slug: Schema.String,
  name: LocalizedName,
  seats: Schema.Array(DistrictSeatToday),
  vacancyCheck: Schema.NullOr(MemberListCheck),
  lokSabhaSeats: Schema.Array(DistrictMpSeat),
  mpCheck: Schema.NullOr(MemberListCheck),
  elections: Schema.Array(DistrictElection),
  partyShares: Schema.Array(DistrictPartyShare),
  partySeatTotals: Schema.Array(PartySeats),
  sources: Schema.Array(SourceRef),
});
export type DistrictRecord = typeof DistrictRecord.Type;

export const SeatRecordKind = Schema.Literals([
  "closest-win",
  "most-candidates",
  "largest-margin",
  "smallest-winning-share",
  "youngest-winner",
  "oldest-winner",
  "highest-turnout",
  "lowest-turnout",
  "highest-nota",
]);
export type SeatRecordKind = typeof SeatRecordKind.Type;

export const RecordFigures = Schema.Union([
  Schema.Struct({
    type: Schema.Literal("lead"),
    winnerVotes: Schema.Number,
    runnerUpVotes: Schema.Number,
  }),
  Schema.Struct({ type: Schema.Literal("share"), part: Schema.Number, whole: Schema.Number }),
  Schema.Struct({ type: Schema.Literal("count") }),
]);
export type RecordFigures = typeof RecordFigures.Type;

export const RecordSeat = Schema.Struct({
  place: Schema.Number,
  value: Schema.Number,
  figures: RecordFigures,
  election: Election,
  constituency: ConstituencySummary,
  winner: SeatWinner.fields.winner,
  source: SourceRef,
});
export type RecordSeat = typeof RecordSeat.Type;

export const SeatRecord = Schema.Struct({
  kind: SeatRecordKind,
  sinceYear: Schema.Number,
  seats: Schema.Array(RecordSeat),
});
export type SeatRecord = typeof SeatRecord.Type;

export const WomenElected = Schema.Struct({
  place: Schema.Number,
  election: Election,
  won: Schema.Number,
  seats: Schema.Number,
  sources: Schema.Array(SourceRef),
});
export type WomenElected = typeof WomenElected.Type;

export const SeatParties = Schema.Struct({
  constituency: ConstituencySummary,
  parties: Schema.Array(Schema.Struct({ year: Schema.Number, party: Party })),
});
export type SeatParties = typeof SeatParties.Type;

export const PartyChanges = Schema.Struct({
  years: Schema.Array(Schema.Number),
  seatsCompared: Schema.Number,
  differentEveryTime: Schema.Array(SeatParties),
  sameEveryTime: Schema.Array(SeatParties),
  leftOut: Schema.Array(ConstituencySummary),
  sources: Schema.Array(SourceRef),
});
export type PartyChanges = typeof PartyChanges.Type;

export const ElectionRecords = Schema.Struct({
  house: House,
  firstYear: Schema.Number,
  lastYear: Schema.Number,
  seatRecords: Schema.Array(SeatRecord),
  turnoutLeftOut: Schema.Array(
    Schema.Struct({ election: Election, constituency: ConstituencySummary }),
  ),
  womenElected: Schema.Array(WomenElected),
  womenNotRecorded: Schema.Array(Schema.Number),
  partyChanges: PartyChanges,
});
export type ElectionRecords = typeof ElectionRecords.Type;

export const CriminalCase = Schema.Struct({
  description: Schema.String,
  status: Schema.Literals(["pending", "convicted"]),
  source: SourceRef,
});

export const CriminalCases = Schema.Union([
  Schema.Struct({ status: Schema.Literal("not_read") }),
  Schema.Struct({ status: Schema.Literal("none_declared"), source: SourceRef }),
  Schema.Struct({ status: Schema.Literal("declared"), cases: Schema.Array(CriminalCase) }),
]);
export type CriminalCases = typeof CriminalCases.Type;

export const AffidavitHolder = Schema.Literals(["self", "spouse", "huf", "dependants"]);
export type AffidavitHolder = typeof AffidavitHolder.Type;

export const AffidavitSectionKind = Schema.Literals([
  "movable",
  "immovable",
  "liabilities",
  "governmentDues",
  "disputed",
]);
export type AffidavitSectionKind = typeof AffidavitSectionKind.Type;

export const AffidavitRowKind = Schema.Literals([
  "cash",
  "deposits",
  "securities",
  "insurance",
  "loansGiven",
  "vehicles",
  "jewellery",
  "otherMovable",
  "agricultural",
  "nonAgricultural",
  "commercial",
  "residential",
  "otherImmovable",
  "bankLoans",
  "otherLoans",
  "otherLiabilities",
  "accommodationDues",
  "transportDues",
  "incomeTaxDues",
  "gstDues",
  "propertyTaxDues",
  "otherDues",
]);
export type AffidavitRowKind = typeof AffidavitRowKind.Type;

export const AffidavitCell = Schema.Struct({
  holder: AffidavitHolder,
  rupees: Schema.NullOr(Schema.Number),
  note: Schema.NullOr(Schema.String),
  property: Schema.NullOr(
    Schema.Struct({
      count: Schema.NullOr(Schema.Number),
      area: Schema.NullOr(Schema.String),
      inherited: Schema.NullOr(Schema.Literals(["none", "some", "all"])),
    }),
  ),
});
export type AffidavitCell = typeof AffidavitCell.Type;

export const AffidavitSection = Schema.Struct({
  kind: AffidavitSectionKind,
  rows: Schema.Array(
    Schema.Struct({
      kind: AffidavitRowKind,
      page: Schema.NullOr(Schema.Number),
      cells: Schema.Array(AffidavitCell),
    }),
  ),
  total: Schema.NullOr(
    Schema.Struct({ page: Schema.NullOr(Schema.Number), cells: Schema.Array(AffidavitCell) }),
  ),
});
export type AffidavitSection = typeof AffidavitSection.Type;

export const AffidavitStatement = Schema.Struct({
  kind: Schema.Literals(["profession", "incomeSources", "contracts"]),
  holder: Schema.NullOr(AffidavitHolder),
  page: Schema.NullOr(Schema.Number),
  read: Schema.Boolean,
  text: Schema.NullOr(Schema.String),
});
export type AffidavitStatement = typeof AffidavitStatement.Type;

export const AffidavitDetails = Schema.Struct({
  income: Schema.NullOr(
    Schema.Struct({
      page: Schema.NullOr(Schema.Number),
      rows: Schema.Array(
        Schema.Struct({
          holder: AffidavitHolder,
          year: Schema.String,
          rupees: Schema.NullOr(Schema.Number),
        }),
      ),
    }),
  ),
  sections: Schema.Array(AffidavitSection),
  statements: Schema.Array(AffidavitStatement),
});
export type AffidavitDetails = typeof AffidavitDetails.Type;

export const Affidavit = Schema.Union([
  Schema.Struct({ status: Schema.Literal("not_available") }),
  Schema.Struct({
    status: Schema.Literal("available"),
    ...DeclaredTotals.fields,
    education: Schema.NullOr(Schema.Struct({ declared: Schema.String, source: SourceRef })),
    criminalCases: CriminalCases,
    details: Schema.NullOr(AffidavitDetails),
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
  photo: Schema.NullOr(CandidatePhoto),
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
  credits: Schema.Array(PhotoCredit),
  eciPhotoCount: Schema.Number,
});
export type PhotoCredits = typeof PhotoCredits.Type;
