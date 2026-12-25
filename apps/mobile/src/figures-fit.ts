const SPACE_AROUND_COLUMNS = 82;
const AMOUNT_CHARACTER_WIDTH = 8;
const LONGEST_NOTE_WORD_WIDTH = 124;

export const figuresFitSideBySide = ({
  windowWidth,
  fontScale,
  longestAmount,
}: {
  readonly windowWidth: number;
  readonly fontScale: number;
  readonly longestAmount: string;
}): boolean => {
  const columnWidth = (windowWidth - SPACE_AROUND_COLUMNS) / 2;
  const widestText = Math.max(
    LONGEST_NOTE_WORD_WIDTH,
    longestAmount.length * AMOUNT_CHARACTER_WIDTH,
  );
  return columnWidth >= widestText * fontScale;
};
