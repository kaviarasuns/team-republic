import { ingestFail } from "./errors.ts";
import { lineText, type PdfCell, type PdfLine, type PdfPage } from "./pdf-text.ts";

export interface Located {
  readonly page: number;
  readonly line: number;
  readonly cells: readonly PdfCell[];
  readonly text: string;
}

export const at = (line: Located) => `page ${line.page} line ${line.line}`;

export const columns = <K extends string>(
  line: Located,
  names: readonly K[],
  bounds: readonly number[],
): Record<K, string[]> => {
  const result = Object.fromEntries(names.map((name) => [name, [] as string[]])) as Record<
    K,
    string[]
  >;
  for (const cell of line.cells) {
    let index = 0;
    while (index < bounds.length && cell.x >= (bounds[index] ?? Number.POSITIVE_INFINITY)) index++;
    const name = names[index];
    if (name === undefined) ingestFail(`${at(line)}: a cell beyond the last column`);
    result[name].push(cell.text);
  }
  return result;
};

export const single = (values: readonly string[], what: string, where: string): string => {
  const [value] = values;
  if (value === undefined || values.length !== 1) {
    ingestFail(
      `${where}: expected one ${what} cell, found ${values.length} (${values.join(" | ")})`,
    );
  }
  return value;
};

export const optional = (values: readonly string[], what: string, where: string): string =>
  values.length === 0 ? "" : single(values, what, where);

export const checkPercent = (printed: string, part: number, whole: number, where: string) => {
  if (!/^\d+\.\d{2}$/.test(printed))
    ingestFail(`${where}: ${JSON.stringify(printed)} is not a percentage`);
  if (whole === 0) ingestFail(`${where}: a percentage of zero`);
  const computed = (part / whole) * 100;
  if (Math.abs(computed - Number(printed)) > 0.005 + 1e-9) {
    ingestFail(`${where}: prints ${printed}%, ${part} / ${whole} is ${computed.toFixed(4)}%`);
  }
};

export const unrecognised = (line: Located): never =>
  ingestFail(`${at(line)}: unrecognised line ${JSON.stringify(line.text)}`);

export const expectNext = (printed: string | undefined, count: number, line: Located) => {
  if (Number(printed) !== count + 1) {
    ingestFail(`${at(line)}: serial ${printed}, expected ${count + 1}`);
  }
};

export const same = (found: unknown, expected: unknown, what: string) => {
  if (found !== expected) {
    ingestFail(
      `${what}: Detailed Results gives ${JSON.stringify(found)}, printed as ${JSON.stringify(expected)}`,
    );
  }
};

export const checkMisprint = (agrees: boolean, listed: boolean, where: string, what: string) => {
  if (!agrees && !listed) ingestFail(`${where}: ${what}`);
  if (agrees && listed) ingestFail(`${where}: listed as a misprint, but the figures agree`);
};

const sectionOf = <S extends string>(page: PdfPage, titles: readonly S[]): S | null => {
  const found = new Set<S>();
  for (const line of page.lines) {
    const text = lineText(line).toUpperCase();
    for (const title of titles) if (text.endsWith(title)) found.add(title);
  }
  if (found.size > 1) {
    ingestFail(`page ${page.page}: more than one section title (${[...found].join(", ")})`);
  }
  return [...found][0] ?? null;
};

export const splitByTitle = <S extends string>(
  pages: readonly PdfPage[],
  titles: readonly S[],
): ReadonlyMap<S, Located[]> => {
  const sections = new Map<S, Located[]>();
  let current: S | null = null;
  for (const page of pages) {
    const started = sectionOf(page, titles);
    if (started !== null) {
      if (sections.has(started) && started !== current) {
        ingestFail(`page ${page.page}: section ${started} starts a second time`);
      }
      current = started;
    }
    if (current === null) continue;
    const lines = sections.get(current) ?? [];
    page.lines.forEach((line: PdfLine, index) =>
      lines.push({ page: page.page, line: index + 1, cells: line.cells, text: lineText(line) }),
    );
    sections.set(current, lines);
  }
  return sections;
};
