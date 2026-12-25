import {
  type AssembledCandidate,
  type AssembledElection,
  type AssembledParty,
  competitionRanks,
} from "../ingest/assemble.ts";
import {
  abbreviationKey,
  nameKey,
  normalisePartyName,
  storedAbbreviation,
} from "../ingest/party-identity.ts";
import type { AssembledSegment } from "../ingest/store.ts";
import { type LokSabhaByeElection, PARTIES_FOUNDED_WITHIN_THE_TERM } from "./bye-elections.ts";
import type { ByeCard } from "./read-bye-card.ts";
import type { ByeWorkbookResult } from "./read-bye-workbook.ts";

export interface TermParty {
  readonly key: string;
  readonly abbreviation: string | null;
  readonly nameEn: string | null;
}

export const partyByAbbreviation = (
  printed: string,
  termParties: readonly TermParty[],
): TermParty => {
  const listed = termParties.find(
    (party) => storedAbbreviation(printed, party.nameEn) === party.abbreviation,
  );
  if (listed !== undefined) return listed;
  const nameEn = PARTIES_FOUNDED_WITHIN_THE_TERM.get(printed) ?? null;
  return {
    key: abbreviationKey(printed, nameEn),
    abbreviation: storedAbbreviation(printed, nameEn),
    nameEn,
  };
};

export const partyByName = (printed: string, termParties: readonly TermParty[]): TermParty =>
  termParties.find(
    (party) =>
      party.nameEn !== null && normalisePartyName(party.nameEn) === normalisePartyName(printed),
  ) ?? { key: nameKey(printed), abbreviation: null, nameEn: printed };

type CandidateInput = Omit<AssembledCandidate, "partyKey" | "rank" | "isWinner"> & {
  readonly party: TermParty | null;
};

const assemble = (
  election: LokSabhaByeElection,
  seat: Omit<AssembledElection["constituencies"][number], "number" | "districtEn" | "candidates">,
  candidates: readonly CandidateInput[],
): AssembledElection => {
  const ranks = competitionRanks(
    candidates.map((candidate) => candidate.totalVotes),
    `bye-election ${election.id}`,
  );
  const parties = new Map<string, AssembledParty>();
  for (const { party, sourceSheet, sourceRow, sourcePage } of candidates) {
    if (party !== null && !parties.has(party.key)) {
      parties.set(party.key, { ...party, sourceSheet, sourceRow, sourcePage });
    }
  }
  return {
    constituencies: [
      {
        ...seat,
        number: election.seatNumber,
        districtEn: null,
        candidates: candidates.map(({ party, ...candidate }, index) => ({
          ...candidate,
          partyKey: party?.key ?? null,
          rank: ranks[index] ?? 0,
          isWinner: ranks[index] === 1,
        })),
      },
    ],
    parties: [...parties.values()],
  };
};

export const assembleWorkbookResult = (
  { election, seatName, row, candidates }: ByeWorkbookResult,
  sheet: string,
  termParties: readonly TermParty[],
): AssembledElection => {
  const at = (sourceRow: number) => ({ sourceSheet: sheet, sourceRow, sourcePage: null });
  return assemble(
    election,
    { nameEn: seatName, reservation: null, electors: null, notaVotes: null, ...at(row) },
    candidates.map((candidate) => ({
      nameEn: candidate.name,
      sex: null,
      age: null,
      category: null,
      symbol: null,
      party: candidate.party === null ? null : partyByAbbreviation(candidate.party, termParties),
      generalVotes: null,
      postalVotes: null,
      totalVotes: candidate.votes,
      ...at(candidate.row),
    })),
  );
};

export const assembleCard = (
  election: LokSabhaByeElection,
  card: ByeCard,
  termParties: readonly TermParty[],
): { readonly assembled: AssembledElection; readonly segments: readonly AssembledSegment[] } => {
  const at = (sourceRow: number) => ({ sourceSheet: card.sheet, sourceRow, sourcePage: null });
  return {
    assembled: assemble(
      election,
      {
        nameEn: card.seatName,
        reservation: card.reservation,
        electors: card.electors,
        notaVotes: card.nota,
        ...at(card.row),
      },
      card.candidates.map((candidate) => ({
        nameEn: candidate.name,
        sex: candidate.sex,
        age: candidate.age,
        category: candidate.category,
        symbol: candidate.symbol,
        party: candidate.partyName === null ? null : partyByName(candidate.partyName, termParties),
        generalVotes: candidate.general,
        postalVotes: candidate.postal,
        totalVotes: candidate.total,
        ...at(candidate.row),
      })),
    ),
    segments: card.assemblySeats.map((seat, index) => ({
      constituencyNumber: election.seatNumber,
      acNumber: seat.number,
      acNameEn: seat.name,
      electors: seat.electors,
      notaVotes: null,
      ...at(card.row),
      votes: card.candidates.map((candidate, candidateIndex) => ({
        candidateIndex,
        candidateNameEn: candidate.name,
        evmVotes: candidate.byAssemblySeat[index] ?? 0,
        sourceRow: candidate.row,
      })),
    })),
  };
};
