import { CONSTITUENCY_COUNT } from "../ingest/elections.ts";
import { ingestFail } from "../ingest/errors.ts";
import { isSamePerson } from "../lok-sabha/parliament.ts";

export type VacancyReason = "resigned" | "died" | "other";

export interface Vacancy {
  readonly constituencyNumber: number;
  readonly constituency: string;
  readonly member: string;
  readonly reason: VacancyReason;
}

export interface SeatMember {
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
  if ([...marked].sort().join() !== [...noticed].sort().join()) {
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

export const splitByHolder = (
  vacancies: readonly Vacancy[],
  holders: readonly SeatMember[],
): { readonly current: readonly Vacancy[]; readonly filled: readonly Vacancy[] } => {
  const holderOf = new Map(holders.map((holder) => [holder.number, holder.member]));
  const left = (vacancy: Vacancy) =>
    isSamePerson(vacancy.member, holderOf.get(vacancy.constituencyNumber) ?? "");
  return {
    current: vacancies.filter(left),
    filled: vacancies.filter((vacancy) => !left(vacancy)),
  };
};
