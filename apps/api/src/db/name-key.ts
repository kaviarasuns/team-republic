import { type SQL, type SQLWrapper, sql } from "drizzle-orm";

const simplified = (text: SQLWrapper, gap: "" | " "): SQL =>
  sql`regexp_replace(translate(regexp_replace(lower(${text}), '[[:space:][:punct:]]+', ${sql.raw(`'${gap}'`)}, 'g'), 'dzwbgh', 'tlvpk'), '(.)\\1+', '\\1', 'g')`;

export const nameKey = (text: SQLWrapper): SQL => simplified(text, "");

export const nameKeyWords = (text: SQLWrapper): SQL => simplified(text, " ");
