import { graphemes } from "@team-republic/client";

const breakable = (word: string): ReadonlyArray<string> =>
  (word.match(/\(?[^-/(]*[-/]*/g) ?? []).filter((piece) => piece !== "");

export const wrapText = (
  text: string,
  maxWidth: number,
  measure: (text: string) => number,
): ReadonlyArray<string> => {
  const lines: string[] = [];
  let line = "";
  const add = (piece: string, glue: string): boolean => {
    const longer = line === "" ? piece : line + glue + piece;
    if (measure(longer) > maxWidth) return false;
    line = longer;
    return true;
  };
  const startLine = () => {
    if (line !== "") lines.push(line);
    line = "";
  };
  for (const word of text.split(/\s+/).filter((part) => part !== "")) {
    breakable(word).forEach((piece, index) => {
      if (add(piece, index === 0 ? " " : "")) return;
      startLine();
      if (add(piece, "")) return;
      for (const letter of graphemes(piece)) {
        if (add(letter, "")) continue;
        startLine();
        line = letter;
      }
    });
  }
  startLine();
  return lines;
};
