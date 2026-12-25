import {
  type AssembledElection,
  type AssembledParty,
  competitionRanks,
  locationOf,
} from "../ingest/assemble.ts";
import { CONSTITUENCY_COUNT } from "../ingest/elections.ts";
import { ingestFail } from "../ingest/errors.ts";
import {
  abbreviationKey,
  nameKey as partyNameKey,
  storedAbbreviation,
} from "../ingest/party-identity.ts";
import type { AssembledSegment } from "../ingest/store.ts";
import {
  type Cited,
  INDEPENDENT,
  isNotaLine,
  type LokSabhaReports,
  nameKey,
  type ResultLine,
  type SeatLine,
  type SegmentLine,
  type WinnerLine,
} from "./report-lines.ts";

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

const onlyValue = <A, V extends number | string | null>(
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

const candidateKey = (name: string, party: string) => `${nameKey(name)}\n${party}`;

const readable = (key: string) => key.replace("\n", ", ");

const cite = ({ sheet, row, page }: Cited) => ({
  sourceSheet: page === null ? sheet : null,
  sourceRow: row,
  sourcePage: page,
});

const assembleSegments = (
  seat: SeatLine,
  candidates: readonly ResultLine[],
  nota: ResultLine | null,
  lines: readonly SegmentLine[],
): readonly AssembledSegment[] => {
  const where = `PC ${seat.number} ${seat.name}`;
  const indexes = new Map<string, number[]>();
  for (const [index, line] of candidates.entries()) {
    const key = candidateKey(line.name, line.party);
    indexes.set(key, [...(indexes.get(key) ?? []), index]);
  }
  const byCandidate = groupBy(lines, (line) => candidateKey(line.candidate, line.party));
  for (const [key, own] of indexes) {
    same(
      where,
      `EVM votes of ${readable(key)}`,
      sum(own.map((index) => candidates[index]?.general ?? 0)),
      sum((byCandidate.get(key) ?? []).map((line) => line.votes)),
    );
  }
  for (const key of byCandidate.keys()) {
    if (!indexes.has(key)) {
      ingestFail(`${where}: ${readable(key)} is only in the Assembly segments file`);
    }
  }

  const segments = [...groupBy(lines, (line) => line.acNumber)].map(([acNumber, rows]) => {
    const at = `${where}, AC ${acNumber}`;
    const [first] = rows;
    if (first === undefined) ingestFail(`${at}: no rows`);
    const inSegment = groupBy(rows, (line) => candidateKey(line.candidate, line.party));
    for (const [key, own] of indexes) {
      same(at, `rows for ${readable(key)}`, inSegment.get(key)?.length ?? 0, own.length);
    }
    return {
      constituencyNumber: seat.number,
      acNumber,
      acNameEn: onlyValue(rows, (line) => line.acName, at),
      electors: onlyValue(rows, (line) => line.electors, at),
      notaVotes: onlyValue(rows, (line) => line.nota, at),
      ...cite(first),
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
  const printedElectors = segments.flatMap(({ electors }) => (electors === null ? [] : [electors]));
  if (printedElectors.length > 0) {
    same(where, "electors", seat.electors, sum(printedElectors));
  }
  const printedNota = segments.flatMap(({ notaVotes }) => (notaVotes === null ? [] : [notaVotes]));
  if (nota !== null && printedNota.length > 0) {
    same(where, "NOTA votes on EVMs", nota.general ?? 0, sum(printedNota));
  }
  return segments;
};

const checkWinner = (
  seat: SeatLine,
  printed: WinnerLine | undefined,
  candidates: readonly ResultLine[],
  ranks: readonly number[],
) => {
  const where = `PC ${seat.number} ${seat.name}`;
  const first = candidates[ranks.indexOf(1)];
  const second = candidates[ranks.indexOf(2)];
  if (first === undefined || second === undefined) {
    ingestFail(`${where}: no winner or no runner-up`);
  }
  if (printed === undefined) return;
  same(where, "winner", nameKey(first.name), nameKey(printed.winner));
  same(where, "winner's party", first.party, printed.party);
  if (printed.votes !== null) same(where, "winner's votes", first.total, printed.votes);
  if (printed.runnerUpVotes !== null) {
    same(where, "runner-up's votes", second.total, printed.runnerUpVotes);
  }
  if (printed.margin !== null) same(where, "margin", first.total - second.total, printed.margin);
};

const checkVoteSplit = ({ row, general, postal, total }: ResultLine, required: boolean) => {
  if (general === null && postal === null && !required) return;
  if (general === null || postal === null) {
    ingestFail(`row ${row}: general or postal votes are missing`);
  }
  same(`row ${row}`, "general + postal", general + postal, total);
};

export const assembleLokSabha = (
  reports: LokSabhaReports,
  seats: number,
  hasNota: boolean,
  hasSegments = true,
): { readonly assembled: AssembledElection; readonly segments: readonly AssembledSegment[] } => {
  sameNumbers(
    reports.seats.map((seat) => seat.number),
    seats,
    "Lok Sabha constituency numbers",
  );
  if (!hasSegments && reports.segments.length > 0) {
    ingestFail("Assembly segments are printed for an election listed as having none");
  }
  const bySeat = groupBy(reports.results, (line) => nameKey(line.seat));
  const winnersBySeat = groupBy(reports.winners, (line) => nameKey(line.seat));
  const segmentsBySeat = groupBy(reports.segments, (line) => line.seatNumber);
  same("Detailed Result", "constituencies", bySeat.size, seats);
  same(
    "Successful Candidates",
    "constituencies",
    winnersBySeat.size,
    seats - reports.seatsWithoutWinnerLine.length,
  );

  const parties = new Map<string, AssembledParty>();
  const partyKeyOf = (line: ResultLine): string | null => {
    if (line.party === INDEPENDENT) return null;
    const unlisted = reports.unlistedParties.find((party) => party.name === line.party);
    if (unlisted !== undefined) {
      const key = partyNameKey(unlisted.name);
      parties.set(key, { key, abbreviation: null, nameEn: unlisted.name, ...cite(unlisted) });
      return key;
    }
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
  const constituencies = [...reports.seats]
    .sort((a, b) => a.number - b.number)
    .map((seat) => {
      const where = `PC ${seat.number} ${seat.name}`;
      const lines = bySeat.get(nameKey(seat.name)) ?? [];
      const candidates = lines.filter((line) => !isNotaLine(line));
      const [nota = null, ...moreNota] = lines.filter(isNotaLine);
      if ((nota !== null) !== hasNota || moreNota.length > 0 || candidates.length < 2) {
        ingestFail(
          `${where}: expected ${hasNota ? "one NOTA row" : "no NOTA row"} and at least 2 candidates`,
        );
      }
      for (const line of lines) checkVoteSplit(line, hasSegments);
      const valid = sum(candidates.map((line) => line.total));
      if (seat.validVotes !== null) same(where, "valid votes", valid, seat.validVotes);
      const polled = valid + (nota?.total ?? 0);
      if (polled > Math.min(seat.polledVotes ?? seat.electors, seat.electors)) {
        ingestFail(`${where}: ${polled} votes counted, more than were polled or could vote`);
      }
      const ranks = competitionRanks(
        candidates.map((line) => line.total),
        where,
      );
      const [winner, ...moreWinners] = winnersBySeat.get(nameKey(seat.name)) ?? [];
      const isUnlisted = reports.seatsWithoutWinnerLine.includes(seat.number);
      if (moreWinners.length > 0 || (winner === undefined) !== isUnlisted) {
        ingestFail(`${where}: expected ${isUnlisted ? "no line" : "one line"} in the winners list`);
      }
      checkWinner(seat, winner, candidates, ranks);
      if (hasSegments) {
        segments.push(
          ...assembleSegments(seat, candidates, nota, segmentsBySeat.get(seat.number) ?? []),
        );
      }

      return {
        number: seat.number,
        nameEn: seat.name,
        reservation: seat.reservation,
        districtEn: null,
        electors: seat.electors,
        notaVotes: nota?.total ?? null,
        ...cite(seat),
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
            ...cite(line),
          };
        }),
      };
    });
  if (hasSegments) {
    sameNumbers(
      segments.map((segment) => segment.acNumber),
      CONSTITUENCY_COUNT,
      "Assembly constituencies, each in one Lok Sabha constituency,",
    );
  }
  return { assembled: { constituencies, parties: [...parties.values()] }, segments };
};
