import { ingestFail } from "./errors.ts";
import type { PdfCell } from "./pdf-text.ts";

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
