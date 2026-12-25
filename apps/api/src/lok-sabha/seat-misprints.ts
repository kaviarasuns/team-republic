import { ingestFail } from "../ingest/errors.ts";

export interface SeatMisprint {
  readonly seat: number;
  readonly figure: string;
  readonly printed: string | number;
  readonly correct: string | number;
}

export type Agree = (
  seat: number,
  figure: string,
  counted: string | number,
  printed: string | number,
) => void;

export const checkAgainstMisprints = <A>(
  misprints: readonly SeatMisprint[],
  run: (agree: Agree) => A,
): A => {
  const used = new Set<SeatMisprint>();
  const result = run((seat, figure, counted, printed) => {
    const listed = misprints.find((entry) => entry.seat === seat && entry.figure === figure);
    const expected = listed ?? { printed: counted, correct: counted };
    if (counted !== expected.correct || printed !== expected.printed) {
      ingestFail(
        `PC ${seat}, ${figure}: printed as ${JSON.stringify(printed)}, the detailed results give ${JSON.stringify(counted)}${
          listed === undefined
            ? ""
            : `, listed as the misprint ${JSON.stringify(listed.printed)} for ${JSON.stringify(listed.correct)}`
        }`,
      );
    }
    if (listed !== undefined) used.add(listed);
  });
  const unused = misprints.filter((entry) => !used.has(entry));
  if (unused.length > 0) {
    ingestFail(
      `a listed misprint is not in the report: ${unused.map(({ seat, figure }) => `PC ${seat} ${figure}`).join(", ")}`,
    );
  }
  return result;
};
