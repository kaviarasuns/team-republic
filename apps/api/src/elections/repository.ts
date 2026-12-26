import type { AffidavitDetails, House, Reservation } from "@team-republic/contracts";
import { Context, type Effect } from "effect";

export interface SourceRow {
  readonly sourceDocumentId: string;
  readonly publisher: string;
  readonly title: string;
  readonly landingUrl: string;
  readonly sheet: string | null;
  readonly row: number | null;
  readonly page: number | null;
}

export interface ElectionRow {
  readonly id: string;
  readonly house: "assembly" | "lok_sabha";
  readonly kind: "general" | "bye";
  readonly year: number;
  readonly termElectionId: string | null;
  readonly nameEn: string | null;
  readonly nameTa: string | null;
}

export interface ConstituencyRow {
  readonly id: string;
  readonly electionId: string;
  readonly number: number;
  readonly nameEn: string | null;
  readonly nameTa: string | null;
  readonly reservation: Reservation | null;
  readonly districtEn: string | null;
  readonly districtTa: string | null;
  readonly notaVotes: number | null;
  readonly source: SourceRow;
}

export interface PartyRow {
  readonly id: string;
  readonly abbreviation: string | null;
  readonly nameEn: string | null;
  readonly nameTa: string | null;
}

export interface CandidacyRow {
  readonly candidacyId: string;
  readonly candidateId: string;
  readonly candidateNameEn: string | null;
  readonly candidateNameTa: string | null;
  readonly constituencyId: string;
  readonly electionId: string;
  readonly party: PartyRow | null;
  readonly sex: string | null;
  readonly age: number | null;
  readonly category: string | null;
  readonly symbol: string | null;
  readonly generalVotes: number | null;
  readonly postalVotes: number | null;
  readonly totalVotes: number;
  readonly rank: number;
  readonly isWinner: boolean;
  readonly source: SourceRow;
}

export interface DeclaredTotalsRow {
  readonly document: SourceRow;
  readonly pdfUrl: string;
  readonly assetsRupees: number | null;
  readonly assetsPage: number | null;
  readonly liabilitiesRupees: number | null;
  readonly liabilitiesPage: number | null;
  readonly reviewStatus: "unreviewed" | "verified";
}

export interface AffidavitRow extends DeclaredTotalsRow {
  readonly education: string | null;
  readonly educationPage: number | null;
  readonly criminalCasesStatus: "unread" | "none_declared" | "declared";
  readonly criminalCasesPage: number | null;
  readonly criminalCases: ReadonlyArray<{
    readonly description: string;
    readonly status: "pending" | "convicted";
    readonly page: number;
  }>;
  readonly details: AffidavitDetails | null;
}

export interface VacancyRow {
  readonly termElectionId: string;
  readonly constituencyNumber: number;
  readonly memberEn: string;
  readonly reason: "resigned" | "died" | "disqualified" | "other";
  readonly checkedAt: Date;
  readonly source: SourceRow;
}

export interface ParliamentMemberRow {
  readonly constituencyNumber: number;
  readonly nameEn: string;
  readonly partyAbbreviation: string;
  readonly status: string;
  readonly isElectionWinner: boolean;
  readonly checkedAt: Date;
  readonly source: SourceRow;
}

export interface SegmentRow {
  readonly acNumber: number;
  readonly acNameEn: string;
  readonly source: SourceRow;
  readonly votes: ReadonlyArray<{
    readonly candidacyId: string | null;
    readonly candidateNameEn: string;
    readonly evmVotes: number;
  }>;
}

export interface LokSabhaWinnerRow {
  readonly election: ElectionRow;
  readonly constituencyId: string;
  readonly winner: Pick<
    CandidacyRow,
    "candidateId" | "candidateNameEn" | "candidateNameTa" | "party"
  >;
}

export interface DistrictSeatRow {
  readonly number: number;
  readonly nameEn: string;
  readonly nameTa: string;
  readonly reservation: Reservation;
  readonly districtEn: string;
  readonly districtTa: string;
  readonly sources: ReadonlyArray<SourceRow>;
}

export interface SeatWinnerRow extends LokSabhaWinnerRow {
  readonly constituency: ConstituencyRow;
}

export interface SeatWinnerRow {
  readonly constituencyId: string;
  readonly winner: LokSabhaWinnerRow["winner"] & Pick<CandidacyRow, "age">;
}

export interface SeatTallyRow {
  readonly electionId: string;
  readonly constituencyId: string;
  readonly number: number;
  readonly candidates: number;
  readonly electors: number | null;
  readonly notaVotes: number | null;
  readonly candidateVotes: number;
  readonly topVotes: ReadonlyArray<number>;
}

export interface ElectionPartyTallyRow {
  readonly electionId: string;
  readonly party: PartyRow | null;
  readonly candidates: number;
  readonly women: number;
  readonly seatsContested: number;
  readonly seatsWon: number;
  readonly seatsWonByWomen: number;
  readonly votes: number;
}

export interface FoundCandidateRow extends Pick<
  CandidacyRow,
  "candidateId" | "candidateNameEn" | "candidateNameTa" | "party" | "isWinner"
> {
  readonly election: ElectionRow;
  readonly constituency: ConstituencyRow;
}

export interface IdentifiedPartyRow extends PartyRow {
  readonly key: string;
}

export interface PartyTallyRow {
  readonly party: IdentifiedPartyRow;
  readonly electionId: string;
  readonly seatsContested: number;
  readonly seatsWon: number;
  readonly symbols: ReadonlyArray<string | null>;
}

export interface ElectionVotesRow {
  readonly election: ElectionRow;
  readonly seats: number;
  readonly candidateVotes: number;
  readonly notaVotes: number;
  readonly source: SourceRow;
}

export interface PartyCandidacyRow extends Pick<
  CandidacyRow,
  "candidateId" | "candidateNameEn" | "candidateNameTa" | "symbol" | "totalVotes" | "isWinner"
> {
  readonly election: ElectionRow;
  readonly constituency: ConstituencyRow;
  readonly candidateVotes: number;
}

export class ElectionRepository extends Context.Service<
  ElectionRepository,
  {
    readonly listElections: Effect.Effect<ReadonlyArray<ElectionRow>>;
    readonly latestGeneralElection: Effect.Effect<ElectionRow | null>;
    readonly findElection: (id: string) => Effect.Effect<ElectionRow | null>;
    readonly listConstituencies: (
      electionId: string,
    ) => Effect.Effect<ReadonlyArray<ConstituencyRow>>;
    readonly findConstituency: (id: string) => Effect.Effect<ConstituencyRow | null>;
    readonly findConstituencies: (
      ids: ReadonlyArray<string>,
    ) => Effect.Effect<ReadonlyArray<ConstituencyRow>>;
    readonly listByeElectionSeats: (
      termElectionId: string,
      number: number,
    ) => Effect.Effect<
      ReadonlyArray<{ readonly election: ElectionRow; readonly constituency: ConstituencyRow }>
    >;
    readonly listAssemblySeats: (
      number: number,
      fromYear: number,
    ) => Effect.Effect<
      ReadonlyArray<{ readonly electionId: string; readonly constituencyId: string }>
    >;
    readonly listElectionCandidacies: (
      electionId: string,
    ) => Effect.Effect<ReadonlyArray<CandidacyRow>>;
    readonly listSeatTallies: (
      electionIds: ReadonlyArray<string>,
    ) => Effect.Effect<ReadonlyArray<SeatTallyRow>>;
    readonly listElectionPartyTallies: (
      electionIds: ReadonlyArray<string>,
      seatNumbers?: ReadonlyArray<number>,
    ) => Effect.Effect<ReadonlyArray<ElectionPartyTallyRow>>;
    readonly listWinners: (
      electionIds: ReadonlyArray<string>,
    ) => Effect.Effect<ReadonlyArray<SeatWinnerRow>>;
    readonly listElectionDocuments: (
      electionIds: ReadonlyArray<string>,
    ) => Effect.Effect<ReadonlyArray<{ readonly electionId: string; readonly source: SourceRow }>>;
    readonly partySeatTotals: (
      house: House,
    ) => Effect.Effect<ReadonlyArray<{ readonly party: PartyRow; readonly seats: number }>>;
    readonly listPartyTallies: Effect.Effect<ReadonlyArray<PartyTallyRow>>;
    readonly findParty: (id: string) => Effect.Effect<IdentifiedPartyRow | null>;
    readonly listGeneralElectionVotes: Effect.Effect<ReadonlyArray<ElectionVotesRow>>;
    readonly listPartyCandidacies: (
      partyId: string,
      electionId?: string,
    ) => Effect.Effect<ReadonlyArray<PartyCandidacyRow>>;
    readonly listCandidacies: (
      constituencyId: string,
    ) => Effect.Effect<ReadonlyArray<CandidacyRow>>;
    readonly searchCandidates: (
      words: ReadonlyArray<string>,
      limit: number,
    ) => Effect.Effect<{
      readonly total: number;
      readonly rows: ReadonlyArray<FoundCandidateRow>;
    }>;
    readonly findCandidate: (id: string) => Effect.Effect<{
      readonly id: string;
      readonly nameEn: string | null;
      readonly nameTa: string | null;
    } | null>;
    readonly listCandidaciesForCandidate: (
      candidateId: string,
    ) => Effect.Effect<ReadonlyArray<CandidacyRow>>;
    readonly listVacancies: Effect.Effect<ReadonlyArray<VacancyRow>>;
    readonly lokSabhaElection: Effect.Effect<ElectionRow | null>;
    readonly listLokSabhaElections: Effect.Effect<ReadonlyArray<ElectionRow>>;
    readonly listLokSabhaWinners: (
      number: number,
      fromYear: number,
      toYear: number,
    ) => Effect.Effect<ReadonlyArray<LokSabhaWinnerRow>>;
    readonly listByeElections: (house: House) => Effect.Effect<ReadonlyArray<SeatWinnerRow>>;
    readonly listDistrictSeats: Effect.Effect<ReadonlyArray<DistrictSeatRow>>;
    readonly listAssemblyWinners: (
      seatNumbers: ReadonlyArray<number>,
      fromYear: number,
    ) => Effect.Effect<ReadonlyArray<SeatWinnerRow>>;
    readonly listParliamentMembers: Effect.Effect<ReadonlyArray<ParliamentMemberRow>>;
    readonly listLokSabhaSeatsOf: (
      acNumbers: ReadonlyArray<number>,
    ) => Effect.Effect<
      ReadonlyArray<{ readonly acNumber: number; readonly constituency: ConstituencyRow }>
    >;
    readonly listSegments: (constituencyId: string) => Effect.Effect<ReadonlyArray<SegmentRow>>;
    readonly listDeclaredTotals: (
      constituencyId: string,
    ) => Effect.Effect<ReadonlyMap<string, DeclaredTotalsRow>>;
    readonly findAffidavit: (candidacyId: string) => Effect.Effect<AffidavitRow | null>;
  }
>()("ElectionRepository") {}
