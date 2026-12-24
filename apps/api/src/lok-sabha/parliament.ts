import { ingestFail } from "../ingest/errors.ts";

export const SITTING = "Sitting";

export interface ListedMember {
  readonly memberNumber: number;
  readonly name: string;
  readonly party: string;
  readonly constituency: string;
  readonly status: string;
}

export interface SeatWinner {
  readonly number: number;
  readonly constituency: string;
  readonly winner: string;
}

export interface CheckedMember extends ListedMember {
  readonly constituencyNumber: number;
  readonly isElectionWinner: boolean;
}

const asRecord = (value: unknown, what: string): Record<string, unknown> => {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    ingestFail(`Parliament list: ${what} is not an object`);
  }
  return value as Record<string, unknown>;
};

const textOf = (record: Record<string, unknown>, field: string): string => {
  const value = record[field];
  if (typeof value !== "string" || value.trim() === "") {
    ingestFail(`Parliament list: ${field} is missing`);
  }
  return value.replace(/\s+/g, " ").trim();
};

export const parseMemberList = (body: unknown, state: string): readonly ListedMember[] => {
  const record = asRecord(body, "the response");
  const list = record.membersDtoList;
  if (!Array.isArray(list)) ingestFail("Parliament list: membersDtoList is not a list");
  const total = asRecord(record.metaDatasDto, "metaDatasDto").totalElements;
  if (total !== list.length) {
    ingestFail(`Parliament list: ${list.length} members received of ${String(total)}`);
  }
  return list.map((entry) => {
    const member = asRecord(entry, "a member");
    if (textOf(member, "stateName") !== state) {
      ingestFail(`Parliament list: a member of ${textOf(member, "stateName")}, expected ${state}`);
    }
    const memberNumber = member.mpsno;
    if (typeof memberNumber !== "number" || !Number.isSafeInteger(memberNumber)) {
      ingestFail("Parliament list: mpsno is not a number");
    }
    return {
      memberNumber,
      name: textOf(member, "mpFirstLastName"),
      party: textOf(member, "partySname"),
      constituency: textOf(member, "constName"),
      status: textOf(member, "status"),
    };
  });
};

export const readMemberList = (bytes: Uint8Array, state: string): readonly ListedMember[] => {
  let body: unknown;
  try {
    body = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    ingestFail(`Parliament list: the response of ${bytes.byteLength} bytes is not JSON`);
  }
  return parseMemberList(body, state);
};

const seatKey = (name: string) => name.toLowerCase().replace(/[^a-z]/g, "");

const TITLES = new Set(["alias", "shri", "smt", "kumari", "selvi", "thiru", "tmt"]);

const nameWords = (name: string) =>
  name
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter((word) => word.length >= 4 && !TITLES.has(word));

const LONG_WORD = 8;

export const isSamePerson = (left: string, right: string): boolean => {
  const [a, b] = [nameWords(left), nameWords(right)];
  if (a.length === 0 || b.length === 0) return false;
  return (
    a.join("") === b.join("") ||
    a.every((word) => b.includes(word)) ||
    b.every((word) => a.includes(word)) ||
    a.some((word) => word.length >= LONG_WORD && b.includes(word))
  );
};

export const matchMembers = (
  members: readonly ListedMember[],
  seats: readonly SeatWinner[],
): readonly CheckedMember[] => {
  const byName = new Map(seats.map((seat) => [seatKey(seat.constituency), seat]));
  const listedFor = (constituency: string) =>
    members.filter((member) => seatKey(member.constituency) === seatKey(constituency)).length;
  const checked = members.map((member) => {
    const seat = byName.get(seatKey(member.constituency));
    if (seat === undefined) {
      ingestFail(`Parliament list: no Lok Sabha constituency is named ${member.constituency}`);
    }
    return {
      ...member,
      constituencyNumber: seat.number,
      isElectionWinner:
        listedFor(member.constituency) === 1 && isSamePerson(member.name, seat.winner),
    };
  });
  for (const seat of seats) {
    const own = checked.filter((member) => member.constituencyNumber === seat.number);
    const sitting = own.filter((member) => member.status === SITTING);
    if (own.length === 0 || sitting.length > 1) {
      ingestFail(
        `Parliament list: ${seat.constituency} has ${own.length} members, ${sitting.length} sitting`,
      );
    }
  }
  return checked;
};
