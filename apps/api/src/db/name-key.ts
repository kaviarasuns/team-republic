import { type SQL, type SQLWrapper, sql } from "drizzle-orm";

export const nameKey = (text: SQLWrapper): SQL =>
  sql`regexp_replace(translate(regexp_replace(lower(${text}), '[[:space:][:punct:]]+', '', 'g'), 'dzwbgh', 'tlvpk'), '(.)\\1+', '\\1', 'g')`;
