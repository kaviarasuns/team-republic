export const nameTokens = (name: string): string[] =>
  name
    .normalize("NFKD")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, " ")
    .trim()
    .split(" ")
    .filter((token) => token !== "");

export const nameKey = (name: string): string => [...nameTokens(name)].sort().join(" ");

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

export const longTokens = (name: string): string[] =>
  nameTokens(name).filter((token) => token.length >= 3);

export const shareLongToken = (left: string, right: string): boolean => {
  const right3 = new Set(longTokens(right));
  return longTokens(left).some((token) => right3.has(token));
};

export interface MatchCandidate {
  readonly id: string;
  readonly name: string;
  readonly party: string | null;
}

export interface MatchListing<T> {
  readonly name: string;
  readonly party: string | null;
  readonly value: T;
}

export interface MatchResult<T> {
  readonly matched: ReadonlyArray<{
    readonly candidateId: string;
    readonly listing: MatchListing<T>;
    readonly rule: "name" | "name+party" | "party" | "similar" | "name+age";
  }>;
  readonly unmatchedCandidates: ReadonlyArray<MatchCandidate>;
  readonly unmatchedListings: ReadonlyArray<MatchListing<T>>;
}

export const SIMILARITY_THRESHOLD = 0.85;

const partyKey = (party: string | null): string | null => (party === null ? null : squash(party));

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

const namesakeKey = ({ name, party }: { readonly name: string; readonly party: string | null }) =>
  `${nameKey(name)}|${partyKey(party) ?? "IND"}`;

export const namesakeListings = <T>(rest: MatchResult<T>): ReadonlyArray<MatchListing<T>> => {
  const names = new Set(
    rest.unmatchedCandidates.filter((c) => nameKey(c.name) !== "").map(namesakeKey),
  );
  return rest.unmatchedListings.filter((listing) => names.has(namesakeKey(listing)));
};

export const matchNamesakesByAge = <T>(
  rest: MatchResult<T>,
  candidateAge: (candidate: MatchCandidate) => number | null,
  listingAge: (listing: MatchListing<T>) => number | null,
): MatchResult<T> => {
  const byC = groupBy(rest.unmatchedCandidates, namesakeKey);
  const byL = groupBy(rest.unmatchedListings, namesakeKey);
  const matched = [...rest.matched];
  const takenCandidates = new Set<MatchCandidate>();
  const takenListings = new Set<MatchListing<T>>();
  for (const [key, cs] of byC) {
    const ls = byL.get(key) ?? [];
    const ages = [...cs.map(candidateAge), ...ls.map(listingAge)];
    if (key.startsWith("|") || cs.length !== ls.length || ages.includes(null)) continue;
    const pairs = cs.map((candidate) => ({
      candidate,
      same: ls.filter((listing) => listingAge(listing) === candidateAge(candidate)),
    }));
    if (pairs.some(({ same }) => same.length !== 1)) continue;
    if (new Set(pairs.map(({ same }) => same[0])).size !== cs.length) continue;
    for (const { candidate, same } of pairs) {
      takenCandidates.add(candidate);
      takenListings.add(same[0]!);
      matched.push({ candidateId: candidate.id, listing: same[0]!, rule: "name+age" });
    }
  }
  return {
    matched,
    unmatchedCandidates: rest.unmatchedCandidates.filter((c) => !takenCandidates.has(c)),
    unmatchedListings: rest.unmatchedListings.filter((l) => !takenListings.has(l)),
  };
};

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

  {
    const byKeyC = groupBy(openCandidates, (c) => nameKey(c.name));
    const byKeyL = groupBy(openListings, (l) => nameKey(l.name));
    for (const [key, cs] of byKeyC) {
      const ls = byKeyL.get(key);
      if (key !== "" && cs.length === 1 && ls?.length === 1) take(cs[0]!, ls[0]!, "name");
    }
  }

  {
    const byC = groupBy(openCandidates, namesakeKey);
    const byL = groupBy(openListings, namesakeKey);
    for (const [key, cs] of byC) {
      const ls = byL.get(key);
      if (!key.startsWith("|") && cs.length === 1 && ls?.length === 1) {
        take(cs[0]!, ls[0]!, "name+party");
      }
    }
  }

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
