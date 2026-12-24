import { CONSTITUENCY_COUNT } from "../ingest/elections.ts";
import { ingestFail } from "../ingest/errors.ts";

export type VacancyReason = "resigned" | "died" | "disqualified" | "other";

export interface Vacancy {
  readonly constituencyNumber: number;
  readonly constituency: string;
  readonly member: string;
  readonly reason: VacancyReason;
}

export interface ByeElectionWinner {
  readonly number: number;
  readonly member: string;
}

const textOf = (markup: string): string =>
  markup
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/\s+/g, " ")
    .trim();

const NOTICE =
  /vacancy has occurred among the Members of the Tamil Nadu Legislative Assembly, consequent on the (.{1,60}?) of (?:the )?(.{1,80}?)\s*, a Member elected to the Tamil Nadu Legislative Assembly from (\d{1,3})\.\s*(.{1,60}?) Constituency\b/gi;

const HONORIFIC = /^(?:(?:Hon|Thiru|Tmt|Selvi)\.?\s+)+/i;

const reasonOf = (printed: string): VacancyReason => {
  if (/resignation/i.test(printed)) return "resigned";
  if (/demise|death/i.test(printed)) return "died";
  if (/disqualif/i.test(printed)) return "disqualified";
  return "other";
};

const seatKey = (name: string) =>
  name
    .toLowerCase()
    .replace(/vacant/g, "")
    .replace(/[^a-z]/g, "");

export const parseVacancies = (page: string): readonly Vacancy[] => {
  const rows = [...page.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)]
    .map(([, row = ""]) =>
      [...row.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map(([, cell = ""]) => textOf(cell)),
    )
    .filter(([serial = ""]) => /^\d+$/.test(serial));
  if (rows.length !== CONSTITUENCY_COUNT) {
    ingestFail(`Assembly members page: ${rows.length} rows, expected ${CONSTITUENCY_COUNT}`);
  }
  const marked = rows
    .map(([, name = ""]) => name)
    .filter((name) => /\bvacant\b/i.test(name))
    .map(seatKey);
  const vacancies = [...textOf(page).matchAll(NOTICE)].map(
    ([, reason = "", member = "", number = "", constituency = ""]) => ({
      constituencyNumber: Number(number),
      constituency,
      member: member.replace(HONORIFIC, "").trim(),
      reason: reasonOf(reason),
    }),
  );
  const noticed = vacancies.map((vacancy) => seatKey(vacancy.constituency));
  const sameSeats =
    marked.length === noticed.length &&
    marked.every((key) => key !== "") &&
    [...marked].sort().every((key, index) => key === [...noticed].sort()[index]);
  if (!sameSeats) {
    ingestFail(
      `Assembly members page: rows marked vacant are [${marked.join(", ")}], notices are for [${noticed.join(", ")}]`,
    );
  }
  const numbers = new Set(vacancies.map((vacancy) => vacancy.constituencyNumber));
  if (
    numbers.size !== vacancies.length ||
    [...numbers].some((number) => number < 1 || number > CONSTITUENCY_COUNT)
  ) {
    ingestFail(`Assembly members page: vacancy numbers ${[...numbers].join(", ")}`);
  }
  return vacancies;
};

const TITLES = new Set(["dr", "thiru", "tmt", "selvi", "hon", "alias"]);

const nameParts = (name: string) => {
  const parts = name
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter((part) => part !== "" && !TITLES.has(part));
  return {
    words: parts.filter((part) => part.length >= 3),
    initials: parts.filter((part) => part.length < 3).flatMap((part) => [...part]),
  };
};

export const isSomeoneElse = (left: string, right: string): boolean => {
  const [a, b] = [nameParts(left), nameParts(right)];
  if (a.words.length === 0 || b.words.length === 0) return false;
  const [short, long] = a.words.length <= b.words.length ? [a, b] : [b, a];
  const sameWords =
    a.words.join("") === b.words.join("") || short.words.every((word) => long.words.includes(word));
  if (!sameWords) return true;
  const covers = (whole: typeof a, part: typeof a) => {
    const letters = [...whole.initials, ...whole.words.map((word) => word.charAt(0))];
    return part.initials.every((initial) => letters.includes(initial));
  };
  return !covers(a, b) && !covers(b, a);
};

export const splitFilled = (
  vacancies: readonly Vacancy[],
  byeElectionWinners: readonly ByeElectionWinner[],
): { readonly current: readonly Vacancy[]; readonly filled: readonly Vacancy[] } => {
  const winnerOf = new Map(byeElectionWinners.map(({ number, member }) => [number, member]));
  const isFilled = (vacancy: Vacancy) => {
    const winner = winnerOf.get(vacancy.constituencyNumber);
    return winner !== undefined && isSomeoneElse(vacancy.member, winner);
  };
  return {
    current: vacancies.filter((vacancy) => !isFilled(vacancy)),
    filled: vacancies.filter(isFilled),
  };
};
