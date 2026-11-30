/**
 * Matches people listed by an outside source (the ECI affidavit portal, a
 * Wikipedia member table) to the candidacies we stored from the ECI results
 * files. Names are compared in a normalised form, never guessed: anything
 * ambiguous is left unmatched, so a wrong photo is never attached to a
 * candidate.
 */

/** Upper-case letter and digit runs, so "K.Selvaraj", "K. SELVARAJ" and "Selvaraj K" compare equal. */
export const nameTokens = (name: string): string[] =>
  name
    .normalize("NFKD")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, " ")
    .trim()
    .split(" ")
    .filter((token) => token !== "");

/** Order-free key: the sorted tokens. */
export const nameKey = (name: string): string => [...nameTokens(name)].sort().join(" ");

/** Letters and digits only, for comparing constituency and party names across sources. */
export const squash = (value: string): string =>
  value
    .normalize("NFKD")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");

const bigrams = (value: string): Map<string, number> => {
  const counts = new Map<string, number>();
  for (let i = 0; i < value.length - 1; i += 1) {
    const pair = value.slice(i, i + 2);
    counts.set(pair, (counts.get(pair) ?? 0) + 1);
  }
  return counts;
};

/**
 * Dice coefficient over letter pairs of the sorted, joined tokens. 1 means the
 * same letters in the same token order; "SAMPATHKUMAR S" against
 * "S SAMPATH KUMAR" scores high, two different people usually score low.
 */
export const nameSimilarity = (left: string, right: string): number => {
  const a = nameTokens(left).sort().join("");
  const b = nameTokens(right).sort().join("");
  if (a.length < 2 || b.length < 2) return a === b ? 1 : 0;
  const pairsA = bigrams(a);
  const pairsB = bigrams(b);
  let shared = 0;
  for (const [pair, count] of pairsA) shared += Math.min(count, pairsB.get(pair) ?? 0);
  return (2 * shared) / (a.length - 1 + (b.length - 1));
};

/** Tokens of three or more letters, the part of an Indian name that is not an initial. */
export const longTokens = (name: string): string[] =>
  nameTokens(name).filter((token) => token.length >= 3);

/** True when both names share at least one non-initial token, e.g. "T. J. Govindrajan" and "Govindrajan T.j". */
export const shareLongToken = (left: string, right: string): boolean => {
  const right3 = new Set(longTokens(right));
  return longTokens(left).some((token) => right3.has(token));
};

export interface MatchCandidate {
  readonly id: string;
  readonly name: string;
  /** Null for an independent candidate. */
  readonly party: string | null;
}

export interface MatchListing<T> {
  readonly name: string;
  /** Null for an independent candidate. */
  readonly party: string | null;
  readonly value: T;
}

export interface MatchResult<T> {
  readonly matched: ReadonlyArray<{
    readonly candidateId: string;
    readonly listing: MatchListing<T>;
    readonly rule: "name" | "name+party" | "party" | "similar";
  }>;
  readonly unmatchedCandidates: ReadonlyArray<MatchCandidate>;
  readonly unmatchedListings: ReadonlyArray<MatchListing<T>>;
}

/** Minimum similarity for the last, fuzzy pass. Chosen so initials-order and spacing differences pass. */
export const SIMILARITY_THRESHOLD = 0.85;

const partyKey = (party: string | null): string | null => (party === null ? null : squash(party));

/**
 * Matches one constituency's listings to its candidacies, in passes:
 *
 * 1. the same name key, when that key is unique on both sides;
 * 2. the same name key and the same party, for names that repeat;
 * 3. the only remaining listing and candidate of the same (non-independent) party;
 * 4. the best mutual name similarity at or above SIMILARITY_THRESHOLD, when no
 *    other pair ties with it.
 *
 * Every pass only considers what earlier passes left. Two people with the
 * same name and party (namesake independents) stay unmatched.
 */
export const matchConstituency = <T>(
  candidates: ReadonlyArray<MatchCandidate>,
  listings: ReadonlyArray<MatchListing<T>>,
): MatchResult<T> => {
  const openCandidates = new Set(candidates);
  const openListings = new Set(listings);
  const matched: Array<MatchResult<T>["matched"][number]> = [];

  const take = (
    candidate: MatchCandidate,
    listing: MatchListing<T>,
    rule: MatchResult<T>["matched"][number]["rule"],
  ) => {
    openCandidates.delete(candidate);
    openListings.delete(listing);
    matched.push({ candidateId: candidate.id, listing, rule });
  };

  const groupBy = <V>(values: Iterable<V>, key: (value: V) => string) => {
    const groups = new Map<string, V[]>();
    for (const value of values) {
      const k = key(value);
      const group = groups.get(k);
      if (group === undefined) groups.set(k, [value]);
      else group.push(value);
    }
    return groups;
  };

  // Pass 1: unique name key on both sides.
  {
    const byKeyC = groupBy(openCandidates, (c) => nameKey(c.name));
    const byKeyL = groupBy(openListings, (l) => nameKey(l.name));
    for (const [key, cs] of byKeyC) {
      const ls = byKeyL.get(key);
      if (key !== "" && cs.length === 1 && ls?.length === 1) take(cs[0]!, ls[0]!, "name");
    }
  }

  // Pass 2: name key plus party, unique on both sides.
  {
    const both = (name: string, party: string | null) =>
      `${nameKey(name)}|${partyKey(party) ?? "IND"}`;
    const byC = groupBy(openCandidates, (c) => both(c.name, c.party));
    const byL = groupBy(openListings, (l) => both(l.name, l.party));
    for (const [key, cs] of byC) {
      const ls = byL.get(key);
      if (!key.startsWith("|") && cs.length === 1 && ls?.length === 1) {
        take(cs[0]!, ls[0]!, "name+party");
      }
    }
  }

  // Pass 3: the only remaining candidate and listing of a party.
  {
    const byC = groupBy(
      [...openCandidates].filter((c) => c.party !== null),
      (c) => partyKey(c.party)!,
    );
    const byL = groupBy(
      [...openListings].filter((l) => l.party !== null),
      (l) => partyKey(l.party)!,
    );
    for (const [key, cs] of byC) {
      const ls = byL.get(key);
      // The names must still look alike, so a party that swapped its candidate is not matched.
      if (
        cs.length === 1 &&
        ls?.length === 1 &&
        (shareLongToken(cs[0]!.name, ls[0]!.name) ||
          nameSimilarity(cs[0]!.name, ls[0]!.name) >= 0.6)
      ) {
        take(cs[0]!, ls[0]!, "party");
      }
    }
  }

  // Pass 4: best mutual similarity, no ties.
  {
    const scored: Array<{ c: MatchCandidate; l: MatchListing<T>; score: number }> = [];
    for (const c of openCandidates) {
      for (const l of openListings) {
        if (partyKey(c.party) !== partyKey(l.party)) continue;
        const score = nameSimilarity(c.name, l.name);
        if (score >= SIMILARITY_THRESHOLD) scored.push({ c, l, score });
      }
    }
    scored.sort((a, b) => b.score - a.score);
    for (const { c, l, score } of scored) {
      if (!openCandidates.has(c) || !openListings.has(l)) continue;
      const rival = scored.some(
        (other) =>
          other.score === score &&
          (other.c === c) !== (other.l === l) &&
          openCandidates.has(other.c) &&
          openListings.has(other.l),
      );
      if (!rival) take(c, l, "similar");
    }
  }

  return {
    matched,
    unmatchedCandidates: [...openCandidates],
    unmatchedListings: [...openListings],
  };
};
