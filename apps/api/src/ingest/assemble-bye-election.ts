import {
  type AssembledCandidate,
  type AssembledElection,
  type AssembledParty,
  competitionRanks,
} from "./assemble.ts";
import type { TnAssemblyByeElection } from "./elections.ts";
import { ingestFail } from "./errors.ts";
import type { ParsedByeElection } from "./parse-bye-election.ts";
import type { ParsedParty } from "./parse-parties.ts";
import {
  abbreviationKey,
  checkSameParty,
  nameKey,
  normalisePartyName,
  storedAbbreviation,
} from "./party-identity.ts";

export { normalisePartyName };

/**
 * Checks one bye-election index card and turns it into one constituency.
 *
 * The file must be the configured one: AC number, report year, and the year
 * and month of "Date(s) Of Poll" must match the configuration, and item
 * VII(10) must say "Yes". Then every figure that the card prints twice must
 * agree:
 *
 * - each candidate's EVM + postal = total;
 * - the candidate rows sum to the TOTAL row, and the TOTAL row equals items
 *   IV(7) (valid EVM votes), V(6) (valid postal votes) and VI(3) (valid
 *   votes), with IV(7) + V(6) = VI(3);
 * - NOTA: IV(5) + V(4) = VI(4);
 * - item I(4) "Contested" equals the number of candidate rows, and serial
 *   numbers run 1, 2, 3, … in the order of falling votes.
 *
 * Ranks come from votes; equal votes share a rank and a tie for first place is
 * an error. The stored NOTA figure is VI(4). Like the general-election reports,
 * a candidate's vote share is taken over candidate votes plus NOTA.
 *
 * Parties. The card prints the full party name only. It is matched, ignoring
 * case, spacing and the apostrophe style, against the parties lists of the
 * configured general elections, in the order given (the general election
 * whose term the bye-election falls in comes first). The first list with that
 * name gives the abbreviation, so the candidate joins the same party row as in
 * the general election. A name no list has is stored by name alone, with no
 * abbreviation; nothing is guessed.
 */

export interface PartyList {
  readonly electionId: string;
  readonly parties: readonly ParsedParty[];
}

/** The abbreviation the first list gives this full name, or null. */
export const resolvePartyAbbreviation = (
  fullName: string,
  lists: readonly PartyList[],
): {
  readonly abbreviation: string;
  readonly listedName: string;
  readonly electionId: string;
} | null => {
  const wanted = normalisePartyName(fullName);
  for (const list of lists) {
    const matches = list.parties.filter((party) => normalisePartyName(party.name) === wanted);
    const abbreviations = new Set(matches.map((party) => party.abbreviation));
    if (abbreviations.size > 1) {
      ingestFail(
        `parties list of ${list.electionId} gives ${JSON.stringify(fullName)} more than one abbreviation (${[...abbreviations].join(", ")})`,
      );
    }
    const [abbreviation] = abbreviations;
    if (abbreviation !== undefined && abbreviation !== "IND" && abbreviation !== "NOTA") {
      return { abbreviation, listedName: matches[0]!.name, electionId: list.electionId };
    }
  }
  return null;
};

export const assembleByeElection = (
  parsed: ParsedByeElection,
  expected: TnAssemblyByeElection,
  lists: readonly PartyList[],
): AssembledElection => {
  const where = `bye-election ${expected.id}`;
  if (parsed.number !== expected.constituencyNumber) {
    ingestFail(`${where}: the file is for AC ${parsed.number}`);
  }
  if (parsed.year !== expected.year || parsed.pollDate.year !== expected.year) {
    ingestFail(
      `${where}: the file is titled ${parsed.year} and polled in ${parsed.pollDate.year}, expected ${expected.year}`,
    );
  }
  if (parsed.pollDate.month !== expected.month) {
    ingestFail(`${where}: poll month is ${parsed.pollDate.month}, expected ${expected.month}`);
  }
  if (parsed.isByeElection !== "Yes") {
    ingestFail(
      `${where}: item VII(10) "Whether this is Bye election" is ${JSON.stringify(parsed.isByeElection)}`,
    );
  }
  if (parsed.candidates.length < 2) {
    ingestFail(`${where}: ${parsed.candidates.length} candidates, expected at least 2`);
  }
  if (parsed.contested !== parsed.candidates.length) {
    ingestFail(
      `${where}: item I(4) says ${parsed.contested} contested, the table lists ${parsed.candidates.length}`,
    );
  }

  const sums = { evm: 0, postal: 0, total: 0 };
  for (const [index, candidate] of parsed.candidates.entries()) {
    const at = `${where} row ${candidate.sourceRow}`;
    if (candidate.serial !== index + 1) {
      ingestFail(`${at}: serial number ${candidate.serial}, expected ${index + 1}`);
    }
    if (candidate.evmVotes + candidate.postalVotes !== candidate.totalVotes) {
      ingestFail(
        `${at}: EVM ${candidate.evmVotes} + postal ${candidate.postalVotes} does not equal total ${candidate.totalVotes}`,
      );
    }
    const previous = parsed.candidates[index - 1];
    if (previous !== undefined && previous.totalVotes < candidate.totalVotes) {
      ingestFail(`${at}: more votes than serial ${previous.serial} above it`);
    }
    sums.evm += candidate.evmVotes;
    sums.postal += candidate.postalVotes;
    sums.total += candidate.totalVotes;
  }
  const printed = parsed.printedTotal;
  const totalRow = `TOTAL row ${printed.sourceRow}`;
  if (sums.evm !== printed.evmVotes || sums.postal !== printed.postalVotes) {
    ingestFail(
      `${where}: candidate rows sum to ${sums.evm} EVM / ${sums.postal} postal, ${totalRow} prints ${printed.evmVotes} / ${printed.postalVotes}`,
    );
  }
  if (sums.total !== printed.totalVotes) {
    ingestFail(
      `${where}: candidate rows sum to ${sums.total}, ${totalRow} prints ${printed.totalVotes}`,
    );
  }
  if (
    printed.evmVotes !== parsed.validEvm ||
    printed.postalVotes !== parsed.validPostal ||
    printed.totalVotes !== parsed.validTotal
  ) {
    ingestFail(
      `${where}: ${totalRow} prints ${printed.evmVotes}/${printed.postalVotes}/${printed.totalVotes}, items IV(7)/V(6)/VI(3) print ${parsed.validEvm}/${parsed.validPostal}/${parsed.validTotal}`,
    );
  }
  if (parsed.validEvm + parsed.validPostal !== parsed.validTotal) {
    ingestFail(
      `${where}: valid votes IV(7) ${parsed.validEvm} + V(6) ${parsed.validPostal} do not equal VI(3) ${parsed.validTotal}`,
    );
  }
  if (parsed.notaEvm + parsed.notaPostal !== parsed.notaTotal) {
    ingestFail(
      `${where}: NOTA IV(5) ${parsed.notaEvm} + V(4) ${parsed.notaPostal} does not equal VI(4) ${parsed.notaTotal}`,
    );
  }

  const ranks = competitionRanks(
    parsed.candidates.map((candidate) => candidate.totalVotes),
    where,
  );

  const parties = new Map<string, AssembledParty>();
  const keyFor = (partyName: string, sourceRow: number): string => {
    const resolved = resolvePartyAbbreviation(partyName, lists);
    const key =
      resolved === null
        ? nameKey(partyName)
        : abbreviationKey(resolved.abbreviation, resolved.listedName);
    const seen = parties.get(key);
    if (seen !== undefined) {
      checkSameParty(key, seen.nameEn, partyName);
    } else {
      parties.set(key, {
        key,
        abbreviation: resolved === null ? null : storedAbbreviation(resolved.abbreviation),
        nameEn: partyName,
        sourceSheet: parsed.sheet,
        sourceRow,
        sourcePage: null,
      });
    }
    return key;
  };

  const candidates: AssembledCandidate[] = parsed.candidates.map((candidate, index) => {
    const rank = ranks[index];
    if (rank === undefined) ingestFail(`${where}: missing rank for ${candidate.name}`);
    return {
      nameEn: candidate.name,
      sex: candidate.sex,
      age: candidate.age,
      category: candidate.category,
      symbol: candidate.symbol,
      partyKey:
        candidate.partyName === null ? null : keyFor(candidate.partyName, candidate.sourceRow),
      generalVotes: candidate.evmVotes,
      postalVotes: candidate.postalVotes,
      totalVotes: candidate.totalVotes,
      rank,
      isWinner: rank === 1,
      sourceSheet: parsed.sheet,
      sourceRow: candidate.sourceRow,
      sourcePage: null,
    };
  });

  return {
    constituencies: [
      {
        number: parsed.number,
        nameEn: parsed.name,
        reservation: parsed.reservation,
        districtEn: parsed.district,
        electors: parsed.electors,
        notaVotes: parsed.notaTotal,
        sourceSheet: parsed.sheet,
        sourceRow: parsed.constituencyRow,
        sourcePage: null,
        candidates,
      },
    ],
    parties: [...parties.values()],
  };
};
