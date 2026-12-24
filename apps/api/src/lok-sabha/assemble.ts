import {
  type AssembledElection,
  type AssembledParty,
  competitionRanks,
  locationOf,
} from "../ingest/assemble.ts";
import { CONSTITUENCY_COUNT } from "../ingest/elections.ts";
import { ingestFail } from "../ingest/errors.ts";
import type { ParsedParty } from "../ingest/parse-parties.ts";
import { abbreviationKey, storedAbbreviation } from "../ingest/party-identity.ts";
import type { AssembledSegment } from "../ingest/store.ts";
import { isNotaLine, type ResultLine, type SegmentLine, type WinnerLine } from "./parse-reports.ts";

const INDEPENDENT = "IND";

export interface LokSabhaReports {
  readonly results: readonly ResultLine[];
  readonly winners: readonly WinnerLine[];
  readonly segments: readonly SegmentLine[];
  readonly parties: readonly ParsedParty[];
}

const groupBy = <A, K>(items: readonly A[], keyOf: (item: A) => K): Map<K, A[]> => {
  const groups = new Map<K, A[]>();
  for (const item of items) {
    const group = groups.get(keyOf(item));
    if (group === undefined) groups.set(keyOf(item), [item]);
    else group.push(item);
  }
  return groups;
};

const sum = (numbers: readonly number[]) => numbers.reduce((total, n) => total + n, 0);

const same = (where: string, what: string, left: number | string, right: number | string) => {
  if (left !== right) ingestFail(`${where}: ${what}: ${left} in one place, ${right} in another`);
};

const onlyValue = <A, V extends number | string>(
  items: readonly A[],
  pick: (item: A) => V,
  what: string,
): V => {
  const values = [...new Set(items.map(pick))];
  const [value] = values;
  if (value === undefined || values.length !== 1) {
    ingestFail(`${what}: expected one value, found ${values.join(", ") || "none"}`);
  }
  return value;
};

const sameNumbers = (found: Iterable<number>, count: number, what: string) => {
  const sorted = [...found].sort((a, b) => a - b);
  if (sorted.length !== count || sorted.some((number, index) => number !== index + 1)) {
    ingestFail(`${what} are not 1 to ${count}: ${sorted.join(", ")}`);
  }
};

const candidateKey = (name: string, party: string) => `${name}\n${party}`;

const assembleSegments = (
  winner: WinnerLine,
  candidates: readonly ResultLine[],
  nota: ResultLine,
  lines: readonly SegmentLine[],
): readonly AssembledSegment[] => {
  const where = `PC ${winner.number} ${winner.seat}`;
  same(
    where,
    "electors",
    nota.electors,
    onlyValue(lines, (line) => line.seatElectors, where),
  );
  const indexes = new Map<string, number[]>();
  for (const [index, line] of candidates.entries()) {
    const key = candidateKey(line.name, line.party);
    indexes.set(key, [...(indexes.get(key) ?? []), index]);
  }
  const byCandidate = groupBy(lines, (line) => candidateKey(line.candidate, line.party));
  for (const [key, own] of indexes) {
    same(
      where,
      `EVM votes of ${key.replace("\n", ", ")}`,
      sum(own.map((index) => candidates[index]?.general ?? 0)),
      sum((byCandidate.get(key) ?? []).map((line) => line.votes)),
    );
  }
  for (const key of byCandidate.keys()) {
    if (!indexes.has(key)) {
      ingestFail(`${where}: ${key.replace("\n", ", ")} is only in the Assembly segments file`);
    }
  }

  const segments = [...groupBy(lines, (line) => line.acNumber)].map(([acNumber, rows]) => {
    const at = `${where}, AC ${acNumber}`;
    const [first] = rows;
    if (first === undefined) ingestFail(`${at}: no rows`);
    const inSegment = groupBy(rows, (line) => candidateKey(line.candidate, line.party));
    for (const [key, own] of indexes) {
      same(at, `rows for ${key.replace("\n", ", ")}`, inSegment.get(key)?.length ?? 0, own.length);
    }
    return {
      constituencyNumber: winner.number,
      acNumber,
      acNameEn: onlyValue(rows, (line) => line.acName, at),
      electors: onlyValue(rows, (line) => line.electors, at),
      notaVotes: onlyValue(rows, (line) => line.nota, at),
      sourceSheet: first.sheet,
      sourceRow: first.row,
      votes: rows.map((line) => {
        const own = indexes.get(candidateKey(line.candidate, line.party)) ?? [];
        return {
          candidateIndex: own.length === 1 ? (own[0] ?? null) : null,
          candidateNameEn: line.candidate,
          evmVotes: line.votes,
          sourceRow: line.row,
        };
      }),
    };
  });
  same(where, "NOTA votes on EVMs", nota.general, sum(segments.map((s) => s.notaVotes)));
  return segments;
};

const checkWinner = (
  winner: WinnerLine,
  candidates: readonly ResultLine[],
  ranks: readonly number[],
) => {
  const where = `PC ${winner.number} ${winner.seat}`;
  const first = candidates[ranks.indexOf(1)];
  const second = candidates[ranks.indexOf(2)];
  if (first === undefined || second === undefined) {
    ingestFail(`${where}: no winner or no runner-up`);
  }
  same(where, "winner", first.name, winner.winner);
  same(where, "winner's party", first.party, winner.party);
  same(where, "winner's votes", first.total, winner.votes);
  same(where, "runner-up's votes", second.total, winner.runnerUpVotes);
  same(where, "margin", first.total - second.total, winner.margin);
};

export const assembleLokSabha = (
  reports: LokSabhaReports,
  seats: number,
): { readonly assembled: AssembledElection; readonly segments: readonly AssembledSegment[] } => {
  sameNumbers(
    reports.winners.map((winner) => winner.number),
    seats,
    "Lok Sabha constituency numbers",
  );
  sameNumbers(
    new Set(reports.segments.map((line) => line.acNumber)),
    CONSTITUENCY_COUNT,
    "Assembly constituency numbers",
  );
  const bySeat = groupBy(reports.results, (line) => line.seat);
  const segmentsBySeat = groupBy(reports.segments, (line) => line.seatNumber);
  same("Detailed Result", "constituencies", bySeat.size, seats);

  const parties = new Map<string, AssembledParty>();
  const partyKeyOf = (line: ResultLine): string | null => {
    if (line.party === INDEPENDENT) return null;
    const listed = reports.parties.filter((party) => party.abbreviation === line.party);
    const [party] = listed;
    if (party === undefined || listed.length !== 1) {
      ingestFail(
        `row ${line.row}: party ${line.party} is ${listed.length} times in the parties list`,
      );
    }
    const key = abbreviationKey(party.abbreviation, party.name);
    parties.set(key, {
      key,
      abbreviation: storedAbbreviation(party.abbreviation, party.name),
      nameEn: party.name,
      ...locationOf(party),
    });
    return key;
  };

  const segments: AssembledSegment[] = [];
  const constituencies = [...reports.winners]
    .sort((a, b) => a.number - b.number)
    .map((winner) => {
      const where = `PC ${winner.number} ${winner.seat}`;
      const lines = bySeat.get(winner.seat) ?? [];
      const candidates = lines.filter((line) => !isNotaLine(line));
      const [nota, ...moreNota] = lines.filter(isNotaLine);
      if (nota === undefined || moreNota.length > 0 || candidates.length < 2) {
        ingestFail(`${where}: expected one NOTA row and at least 2 candidates`);
      }
      for (const line of lines) {
        same(`row ${line.row}`, "general + postal", line.general + line.postal, line.total);
      }
      const valid = onlyValue(lines, (line) => line.valid, `${where} valid votes`);
      const polled = onlyValue(lines, (line) => line.polled, `${where} votes polled`);
      onlyValue(lines, (line) => line.electors, `${where} electors`);
      same(where, "valid votes", sum(candidates.map((line) => line.total)), valid);
      same(where, "valid votes", valid, winner.valid);
      if (polled < valid + nota.total) {
        ingestFail(`${where}: ${polled} votes polled, fewer than valid votes plus NOTA`);
      }
      const ranks = competitionRanks(
        candidates.map((line) => line.total),
        where,
      );
      checkWinner(winner, candidates, ranks);

      const ownSegments = segmentsBySeat.get(winner.number) ?? [];
      same(
        where,
        "name",
        winner.seat,
        onlyValue(ownSegments, (line) => line.seat, where),
      );
      segments.push(...assembleSegments(winner, candidates, nota, ownSegments));

      return {
        number: winner.number,
        nameEn: winner.seat,
        reservation: winner.reservation,
        districtEn: null,
        electors: nota.electors,
        notaVotes: nota.total,
        sourceSheet: nota.sheet,
        sourceRow: nota.row,
        sourcePage: null,
        candidates: candidates.map((line, index) => {
          const rank = ranks[index];
          if (rank === undefined) ingestFail(`row ${line.row}: no rank`);
          return {
            nameEn: line.name,
            sex: line.sex,
            age: line.age,
            category: line.category,
            symbol: line.symbol,
            partyKey: partyKeyOf(line),
            generalVotes: line.general,
            postalVotes: line.postal,
            totalVotes: line.total,
            rank,
            isWinner: rank === 1,
            sourceSheet: line.sheet,
            sourceRow: line.row,
            sourcePage: null,
          };
        }),
      };
    });
  sameNumbers(
    segments.map((segment) => segment.acNumber),
    CONSTITUENCY_COUNT,
    "Assembly constituencies, each in one Lok Sabha constituency,",
  );
  return { assembled: { constituencies, parties: [...parties.values()] }, segments };
};
