import { readAmountCell } from "./form26.ts";

const MAX_RUPEES = 1e12;

export const parseAmountSum = (text: string): number | null => {
  let total = 0;
  for (const part of text.split("+")) {
    const cell = readAmountCell(part);
    if (cell === null) return null;
    if (cell.kind === "amount") total += cell.rupees;
  }
  return total <= MAX_RUPEES ? total : null;
};
