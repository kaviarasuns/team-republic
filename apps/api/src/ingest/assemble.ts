import { ingestFail } from "./errors.ts";
import type {
  ParsedCandidate,
  ParsedDetailedResults,
  ParsedTotal,
  VoteBreakdown,
} from "./parse-detailed-results.ts";
import type { ParsedConstituencySummary, Reservation } from "./parse-constituency-summary.ts";
import type { ParsedParty } from "./parse-parties.ts";
import { abbreviationKey, checkSameParty, storedAbbreviation } from "./party-identity.ts";
import type { ParsedWinner } from "./parse-winners.ts";
import { CONSTITUENCY_COUNT, type KnownGaps } from "./elections.ts";

/**
 * Joins the four workbooks and checks them before anything is written.
 *
 * The 2021 successful-candidates file has no AC number. The number used in
 * the comparison is the Detailed Results number of the constituency whose
 * name matches exactly (ignoring case for a listing marked `ignoreCase`,
 * such as 2011's title-case list). A name that does not match is an error, not a fuzzy
 * match, and a name printed for two ACs is an error. When the file prints the
 * AC number (2026), the row is joined on the number and the name must still
 * match; two ACs may then share a name (2026 prints AC 50 and AC 185 both as
 * "TIRUPPATTUR"). Its winner votes, runner-up party and
 * votes, and margin must then equal the Detailed Results figures.
 *
 * A "(SC)" or "(ST)" suffix on the Detailed Results name must equal the
 * summary sheet reservation.
 *
 * Reservation is read from the constituency-summary sheet. Electors and NOTA
 * in that sheet must equal the Detailed Results figures. The stored
 * constituency cites the Detailed Results NOTA row, which is the single row
 * that prints the AC number, the AC name, total electors, and NOTA votes.
 * The summary sheet is the only place the reservation is printed; the schema
 * has one source pointer per constituency, so that second row is not stored.
 *
 * Without a summary sheet (2016) the reservation is the printed name suffix,
 * or null when there is none, and the district is null.
 *
 * Every number from 1 to 234 is either a constituency with a result or one in
 * `knownGaps.pollAdjourned`, which must be exactly the ACs listed without
 * votes. The other known gaps are also exact: an AC in `winnersListOmits`
 * must be missing from the successful-candidates list and every other result
 * must be in it.
 *
 * When the file prints no rank, candidates are ranked by total votes; equal
 * votes share a rank (1, 2, 3, 3, 5). A tie for first place is an error.
 */

export interface AssembledCandidate {
  readonly nameEn: string;
  readonly sex: string | null;
  readonly age: number | null;
  readonly category: string | null;
  /** The election symbol as printed; null when the source prints none. */
  readonly symbol: string | null;
  /** The `key` of an AssembledParty; null for an independent (party abbreviation IND). */
  readonly partyKey: string | null;
  readonly generalVotes: number | null;
  readonly postalVotes: number | null;
  readonly totalVotes: number;
  readonly rank: number;
  readonly isWinner: boolean;
  /** Null for a PDF source. */
  readonly sourceSheet: string | null;
  /** The spreadsheet row, or the line on the PDF page. */
  readonly sourceRow: number;
  /** The 1-based PDF page; null for a spreadsheet. */
  readonly sourcePage: number | null;
}

export interface AssembledConstituency {
  readonly number: number;
  readonly nameEn: string;
  /** Null when no file prints it (2016 general seats). */
  readonly reservation: Reservation | null;
  readonly districtEn: string | null;
  readonly electors: number | null;
  /** Null before NOTA existed (2013). */
  readonly notaVotes: number | null;
  readonly sourceSheet: string | null;
  readonly sourceRow: number;
  readonly sourcePage: number | null;
  readonly candidates: readonly AssembledCandidate[];
}

export interface AssembledParty {
  /** `party.key`: see party-identity.ts. */
  readonly key: string;
  /**
   * The abbreviation shown, after RENAMED_ABBREVIATIONS. Null for a
   * bye-election party no configured parties list abbreviates.
   */
  readonly abbreviation: string | null;
  readonly nameEn: string;
  readonly sourceSheet: string | null;
  readonly sourceRow: number;
  readonly sourcePage: number | null;
}

/** Sheet, row and page for a stored row: a PDF location has no sheet. */
export const locationOf = (source: {
  readonly sourceSheet: string;
  readonly sourceRow: number;
  readonly sourcePage?: number;
}) =>
  source.sourcePage === undefined
    ? { sourceSheet: source.sourceSheet, sourceRow: source.sourceRow, sourcePage: null }
    : { sourceSheet: null, sourceRow: source.sourceRow, sourcePage: source.sourcePage };

export interface AssembledElection {
  readonly constituencies: readonly AssembledConstituency[];
  readonly parties: readonly AssembledParty[];
}

export interface ResultSources {
  readonly detailed: ParsedDetailedResults;
  readonly parties: readonly ParsedParty[];
  readonly winners: readonly ParsedWinner[];
  /** Null when ECI publishes no constituency-summary XLSX for the year. */
  readonly summaries: readonly ParsedConstituencySummary[] | null;
}

/** The `party.key` of a party abbreviation printed in Detailed Results. */
const partyKeyFor = (
  abbreviation: string,
  partyByAbbreviation: ReadonlyMap<string, ParsedParty>,
): string => {
  const party = partyByAbbreviation.get(abbreviation);
  if (party === undefined) ingestFail(`party ${abbreviation} is not in the parties list`);
  return abbreviationKey(abbreviation, party.name);
};

const addUp = (general: number | null, postal: number | null, total: number, where: string) => {
  if (general !== null && postal !== null && general + postal !== total) {
    ingestFail(`${where}: general ${general} + postal ${postal} does not equal total ${total}`);
  }
};

const columnSum = (
  candidates: readonly ParsedCandidate[],
  nota: VoteBreakdown | null,
  pick: (votes: VoteBreakdown) => number | null,
  printed: number | null,
  where: string,
) => {
  if (printed === null) return;
  const parts = [
    ...candidates.map((candidate) => pick(candidate.votes)),
    ...(nota === null ? [] : [pick(nota)]),
  ];
  if (parts.some((part) => part === null)) {
    ingestFail(
      `${where}: a printed total cannot be checked because a candidate or NOTA figure is blank`,
    );
  }
  const sum = parts.reduce<number>((total, part) => total + (part ?? 0), 0);
  if (sum !== printed)
    ingestFail(`${where}: candidate votes plus NOTA are ${sum}, the file prints ${printed}`);
};

const ranksFor = (candidates: readonly ParsedCandidate[], where: string): number[] => {
  const fileRanks = candidates.map((candidate) => candidate.fileRank);
  const present = fileRanks.filter((rank): rank is number => rank !== null);
  if (present.length === candidates.length) {
    const seen = new Set<number>();
    for (const rank of present) {
      if (rank < 1) ingestFail(`${where}: rank ${rank} is not a positive integer`);
      if (seen.has(rank)) ingestFail(`${where}: rank ${rank} is printed twice`);
      seen.add(rank);
    }
    return present;
  }
  if (present.length > 0)
    ingestFail(`${where}: some candidates have a printed rank and some do not`);

  return competitionRanks(
    candidates.map((candidate) => candidate.votes.totalVotes),
    where,
  );
};

/**
 * Ranks by votes, most first; equal votes share a rank (1, 2, 3, 3, 5). A tie
 * for first place is an error: the file would not say who won.
 */
export const competitionRanks = (votes: readonly number[], where: string): number[] => {
  const order = votes.map((total, index) => ({ index, votes: total }));
  order.sort((left, right) => right.votes - left.votes || left.index - right.index);
  const [first, second] = order;
  if (first !== undefined && second !== undefined && first.votes === second.votes) {
    ingestFail(`${where}: tie for first place on ${first.votes} votes`);
  }
  const ranks = Array.from({ length: votes.length }, () => 0);
  let rank = 0;
  let previousVotes: number | null = null;
  for (const [position, entry] of order.entries()) {
    if (entry.votes !== previousVotes) rank = position + 1;
    previousVotes = entry.votes;
    ranks[entry.index] = rank;
  }
  return ranks;
};

/** Compares the votes, runner-up and margin the successful-candidates file prints, when it prints them. */
const checkListedFigures = (
  listed: ParsedWinner,
  winner: ParsedCandidate,
  ranks: readonly number[],
  candidates: readonly ParsedCandidate[],
  where: string,
) => {
  const row = `successful-candidates row ${listed.sourceRow}`;
  if (listed.totalVotes !== null && listed.totalVotes !== winner.votes.totalVotes) {
    ingestFail(
      `${where}: winner has ${winner.votes.totalVotes} votes in Detailed Results and ${listed.totalVotes} on ${row}`,
    );
  }
  if (listed.runnerUp === null && listed.margin === null) return;
  const runnerUpIndexes = ranks.flatMap((rank, index) => (rank === 2 ? [index] : []));
  const runnerUp = runnerUpIndexes.length === 1 ? candidates[runnerUpIndexes[0] ?? -1] : undefined;
  if (runnerUp === undefined) {
    ingestFail(
      `${where}: ${row} prints a runner-up, Detailed Results has ${runnerUpIndexes.length} rank-2 candidates`,
    );
  }
  if (
    listed.runnerUp !== null &&
    (listed.runnerUp.partyAbbreviation !== runnerUp.partyAbbreviation ||
      listed.runnerUp.totalVotes !== runnerUp.votes.totalVotes)
  ) {
    ingestFail(
      `${where}: Detailed Results rank 2 is ${runnerUp.partyAbbreviation} with ${runnerUp.votes.totalVotes} votes, ${row} prints ${listed.runnerUp.partyAbbreviation} with ${listed.runnerUp.totalVotes}`,
    );
  }
  const margin = winner.votes.totalVotes - runnerUp.votes.totalVotes;
  if (listed.margin !== null && listed.margin !== margin) {
    ingestFail(
      `${where}: ${row} prints a margin of ${listed.margin}, Detailed Results gives ${margin}`,
    );
  }
};

const sortedNumbers = (numbers: Iterable<number>) =>
  [...numbers].sort((left, right) => left - right);

/** Fails unless the two sets hold the same numbers. */
const sameNumbers = (found: Iterable<number>, expected: Iterable<number>, what: string) => {
  const left = sortedNumbers(new Set(found));
  const right = sortedNumbers(new Set(expected));
  if (left.join(",") !== right.join(",")) {
    ingestFail(`${what}: found [${left.join(", ")}], expected [${right.join(", ")}]`);
  }
};

/** Exact match, or a match ignoring case when the listing prints another case. */
const sameName = (printed: string, listed: string, ignoreCase: boolean): boolean =>
  ignoreCase ? printed.toUpperCase() === listed.toUpperCase() : printed === listed;

export const assembleResults = (
  sources: ResultSources,
  knownGaps: KnownGaps = {},
): AssembledElection => {
  const { constituencies } = sources.detailed;
  const adjourned = sources.detailed.adjourned;
  sameNumbers(
    adjourned.map((constituency) => constituency.number),
    knownGaps.pollAdjourned ?? [],
    "ACs listed without votes (poll adjourned)",
  );
  const polledCount = CONSTITUENCY_COUNT - adjourned.length;
  if (constituencies.length !== polledCount) {
    ingestFail(`expected ${polledCount} constituencies, found ${constituencies.length}`);
  }
  const numbers = sortedNumbers([
    ...constituencies.map((constituency) => constituency.number),
    ...adjourned.map((constituency) => constituency.number),
  ]);
  for (let index = 0; index < CONSTITUENCY_COUNT; index++) {
    if (numbers[index] !== index + 1) {
      ingestFail(
        `constituency numbers are not 1..${CONSTITUENCY_COUNT}; position ${index + 1} is ${numbers[index]}`,
      );
    }
  }

  const partyByAbbreviation = new Map<string, ParsedParty>();
  for (const party of sources.parties) {
    if (partyByAbbreviation.has(party.abbreviation)) {
      ingestFail(`duplicate party abbreviation ${party.abbreviation}`);
    }
    partyByAbbreviation.set(party.abbreviation, party);
  }

  const summaryByNumber = new Map<number, ParsedConstituencySummary>();
  for (const summary of sources.summaries ?? []) {
    if (summaryByNumber.has(summary.number))
      ingestFail(`duplicate constituency summary for AC ${summary.number}`);
    summaryByNumber.set(summary.number, summary);
  }
  if (sources.summaries !== null && summaryByNumber.size !== polledCount) {
    ingestFail(`expected ${polledCount} constituency summaries, found ${summaryByNumber.size}`);
  }

  const nameByNumber = new Map<number, string>();
  const numberByName = new Map<string, number>();
  const repeatedNames = new Set<string>();
  /** The same, keyed by the upper-case name, for a listing in another case. */
  const numberByUpperName = new Map<string, number>();
  const repeatedUpperNames = new Set<string>();
  for (const constituency of constituencies) {
    nameByNumber.set(constituency.number, constituency.name);
    if (numberByName.has(constituency.name)) repeatedNames.add(constituency.name);
    numberByName.set(constituency.name, constituency.number);
    const upper = constituency.name.toUpperCase();
    if (numberByUpperName.has(upper)) repeatedUpperNames.add(upper);
    numberByUpperName.set(upper, constituency.number);
  }
  const winnerByNumber = new Map<number, ParsedWinner>();
  for (const winner of sources.winners) {
    const row = `successful-candidates row ${winner.sourceRow}`;
    let number: number;
    if (winner.constituencyNumber !== null) {
      number = winner.constituencyNumber;
      const name = nameByNumber.get(number);
      if (name === undefined) ingestFail(`${row}: AC ${number} is not in Detailed Results`);
      if (!sameName(name, winner.constituencyName, winner.ignoreCase)) {
        ingestFail(
          `${row}: AC ${number} is named ${JSON.stringify(winner.constituencyName)}, Detailed Results names it ${JSON.stringify(name)}`,
        );
      }
    } else {
      const key = winner.ignoreCase
        ? winner.constituencyName.toUpperCase()
        : winner.constituencyName;
      if ((winner.ignoreCase ? repeatedUpperNames : repeatedNames).has(key)) {
        ingestFail(
          `${row}: constituency ${JSON.stringify(winner.constituencyName)} names more than one AC and the file prints no AC number`,
        );
      }
      const found = (winner.ignoreCase ? numberByUpperName : numberByName).get(key);
      if (found === undefined) {
        ingestFail(
          `${row}: constituency ${JSON.stringify(winner.constituencyName)} does not match a Detailed Results name`,
        );
      }
      number = found;
    }
    if (winnerByNumber.has(number))
      ingestFail(`AC ${number} has two rows in the successful-candidates file`);
    winnerByNumber.set(number, winner);
  }

  const omittedWinners = new Set(knownGaps.winnersListOmits ?? []);
  const grand = { general: 0, postal: 0, total: 0 };
  const assembled: AssembledConstituency[] = constituencies.map((constituency) => {
    const where = `AC ${constituency.number} ${constituency.name}`;
    if (constituency.candidates.length < 2) {
      ingestFail(`${where}: ${constituency.candidates.length} candidates, expected at least 2`);
    }
    const summary = summaryByNumber.get(constituency.number);
    if (sources.summaries !== null) {
      if (summary === undefined) ingestFail(`${where}: no constituency-summary sheet`);
      if (summary.name !== constituency.name) {
        ingestFail(
          `${where}: name ${JSON.stringify(constituency.name)} in Detailed Results, ${JSON.stringify(summary.name)} in the summary sheet ${summary.sourceSheet}`,
        );
      }
      if (
        constituency.reservationSuffix !== null &&
        constituency.reservationSuffix !== summary.reservation
      ) {
        ingestFail(
          `${where}: Detailed Results prints (${constituency.reservationSuffix}), the summary sheet ${summary.sourceSheet} says ${summary.reservation}`,
        );
      }
      if (summary.electors !== constituency.electors) {
        ingestFail(
          `${where}: electors are ${constituency.electors} in Detailed Results and ${summary.electors} on summary row ${summary.electorsRow}`,
        );
      }
      if (summary.notaVotes !== (constituency.nota?.totalVotes ?? null)) {
        ingestFail(
          `${where}: NOTA votes are ${constituency.nota?.totalVotes ?? "not printed"} on Detailed Results row ${constituency.nota?.sourceRow ?? "-"} and ${summary.notaVotes} on summary row ${summary.notaRow}`,
        );
      }
    }

    if (constituency.nota !== null) {
      addUp(
        constituency.nota.generalVotes,
        constituency.nota.postalVotes,
        constituency.nota.totalVotes,
        `${where} NOTA row ${constituency.nota.sourceRow}`,
      );
    }
    addUp(
      constituency.printedTotal.generalVotes,
      constituency.printedTotal.postalVotes,
      constituency.printedTotal.totalVotes,
      `${where} TURN OUT row ${constituency.printedTotal.sourceRow}`,
    );
    for (const candidate of constituency.candidates) {
      addUp(
        candidate.votes.generalVotes,
        candidate.votes.postalVotes,
        candidate.votes.totalVotes,
        `${where} row ${candidate.sourceRow} ${candidate.name}`,
      );
    }
    columnSum(
      constituency.candidates,
      constituency.nota,
      (votes) => votes.generalVotes,
      constituency.printedTotal.generalVotes,
      `${where} general votes`,
    );
    columnSum(
      constituency.candidates,
      constituency.nota,
      (votes) => votes.postalVotes,
      constituency.printedTotal.postalVotes,
      `${where} postal votes`,
    );
    columnSum(
      constituency.candidates,
      constituency.nota,
      (votes) => votes.totalVotes,
      constituency.printedTotal.totalVotes,
      `${where} total votes`,
    );

    if (sources.detailed.grandTotal !== null) {
      if (
        constituency.printedTotal.generalVotes === null ||
        constituency.printedTotal.postalVotes === null
      ) {
        ingestFail(`${where}: TURN OUT row does not print both general and postal totals`);
      }
      grand.general += constituency.printedTotal.generalVotes;
      grand.postal += constituency.printedTotal.postalVotes;
      grand.total += constituency.printedTotal.totalVotes;
    }

    const ranks = ranksFor(constituency.candidates, where);
    const winnerIndexes = ranks.flatMap((rank, index) => (rank === 1 ? [index] : []));
    if (winnerIndexes.length !== 1)
      ingestFail(`${where}: found ${winnerIndexes.length} rank-1 candidates`);
    const winnerIndex = winnerIndexes[0];
    if (winnerIndex === undefined) ingestFail(`${where}: missing rank-1 candidate`);
    const winner = constituency.candidates[winnerIndex];
    if (winner === undefined) ingestFail(`${where}: missing rank-1 candidate`);
    for (const candidate of constituency.candidates) {
      if (candidate.votes.totalVotes > winner.votes.totalVotes) {
        ingestFail(
          `${where}: rank 1 ${winner.name} has ${winner.votes.totalVotes} votes but ${candidate.name} has ${candidate.votes.totalVotes}`,
        );
      }
    }
    const listed = winnerByNumber.get(constituency.number);
    if (listed === undefined) {
      if (!omittedWinners.has(constituency.number))
        ingestFail(`${where}: no row in the successful-candidates file`);
    } else {
      if (omittedWinners.has(constituency.number)) {
        ingestFail(
          `${where}: listed in winnersListOmits, but successful-candidates row ${listed.sourceRow} prints it`,
        );
      }
      if (
        !sameName(winner.name, listed.candidateName, listed.ignoreCase) ||
        listed.partyAbbreviation !== winner.partyAbbreviation
      ) {
        ingestFail(
          `${where}: Detailed Results rank 1 is ${JSON.stringify(winner.name)} (${winner.partyAbbreviation}), successful-candidates row ${listed.sourceRow} is ${JSON.stringify(listed.candidateName)} (${listed.partyAbbreviation})`,
        );
      }
      checkListedFigures(listed, winner, ranks, constituency.candidates, where);
    }

    const candidates: AssembledCandidate[] = constituency.candidates.map((candidate, index) => {
      const rank = ranks[index];
      if (rank === undefined) ingestFail(`${where}: missing rank for ${candidate.name}`);
      if (
        candidate.partyAbbreviation !== "IND" &&
        !partyByAbbreviation.has(candidate.partyAbbreviation)
      ) {
        ingestFail(
          `${where} row ${candidate.sourceRow}: party ${candidate.partyAbbreviation} is not in the parties list`,
        );
      }
      if (candidate.partyAbbreviation === "NOTA") {
        ingestFail(`${where} row ${candidate.sourceRow}: a candidate line is marked NOTA`);
      }
      return {
        nameEn: candidate.name,
        sex: candidate.sex,
        age: candidate.age,
        category: candidate.category,
        symbol: candidate.symbol,
        partyKey:
          candidate.partyAbbreviation === "IND"
            ? null
            : partyKeyFor(candidate.partyAbbreviation, partyByAbbreviation),
        generalVotes: candidate.votes.generalVotes,
        postalVotes: candidate.votes.postalVotes,
        totalVotes: candidate.votes.totalVotes,
        rank,
        isWinner: rank === 1,
        ...locationOf(candidate),
      };
    });

    const cited = constituency.nota ?? constituency.heading;
    if (cited === undefined) ingestFail(`${where}: no NOTA line and no heading to cite`);
    return {
      number: constituency.number,
      nameEn: constituency.name,
      reservation: summary?.reservation ?? constituency.reservationSuffix,
      districtEn: summary?.district ?? null,
      electors: constituency.electors,
      notaVotes: constituency.nota?.totalVotes ?? null,
      ...locationOf(cited),
      candidates,
    };
  });

  const expectedWinners = polledCount - omittedWinners.size;
  if (winnerByNumber.size !== expectedWinners) {
    ingestFail(
      `successful-candidates file has ${winnerByNumber.size} constituencies, expected ${expectedWinners}`,
    );
  }
  for (const number of omittedWinners) {
    if (!nameByNumber.has(number))
      ingestFail(`winnersListOmits names AC ${number}, which has no result in Detailed Results`);
  }
  const printedGrand = sources.detailed.grandTotal;
  if (printedGrand !== null) checkGrandTotal(printedGrand, grand);

  const partiesByKey = new Map<string, AssembledParty>();
  for (const party of sources.parties) {
    if (party.abbreviation === "IND" || party.abbreviation === "NOTA") continue;
    const key = abbreviationKey(party.abbreviation, party.name);
    const seen = partiesByKey.get(key);
    if (seen !== undefined) {
      checkSameParty(key, seen.nameEn, party.name);
      continue;
    }
    partiesByKey.set(key, {
      key,
      abbreviation: storedAbbreviation(party.abbreviation),
      nameEn: party.name,
      ...locationOf(party),
    });
  }
  const parties = [...partiesByKey.values()];

  return {
    constituencies: assembled.sort((left, right) => left.number - right.number),
    parties,
  };
};

const checkGrandTotal = (
  printedGrand: ParsedTotal,
  grand: { readonly general: number; readonly postal: number; readonly total: number },
) => {
  addUp(
    printedGrand.generalVotes,
    printedGrand.postalVotes,
    printedGrand.totalVotes,
    `GRAND TOTAL row ${printedGrand.sourceRow}`,
  );
  if (
    printedGrand.generalVotes !== grand.general ||
    printedGrand.postalVotes !== grand.postal ||
    printedGrand.totalVotes !== grand.total
  ) {
    ingestFail(
      `GRAND TOTAL row ${printedGrand.sourceRow} prints ${printedGrand.generalVotes}/${printedGrand.postalVotes}/${printedGrand.totalVotes}, constituency totals sum to ${grand.general}/${grand.postal}/${grand.total}`,
    );
  }
};
