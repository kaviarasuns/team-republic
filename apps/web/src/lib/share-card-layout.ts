import type { ShareCard, ShareCardNotice, ShareCardRow } from "@team-republic/client";
import { wrapText } from "./wrap-text.ts";

export const CARD_WIDTH = 1080;
export const CARD_HEIGHT = 1350;

const MARGIN = 64;
const INNER = CARD_WIDTH - 2 * MARGIN;
const PADDING = 36;
const MOST_EXTRA_PER_ROW = 110;

const INK = "#171717";
const SOFT = "#525252";
const FAINT = "#737373";

export interface Font {
  readonly size: number;
  readonly weight: 400 | 600 | 700;
}

export type Measure = (text: string, font: Font) => number;

export type Mark =
  | {
      readonly kind: "text";
      readonly text: string;
      readonly x: number;
      readonly y: number;
      readonly font: Font;
      readonly color: string;
      readonly align: "left" | "right";
    }
  | {
      readonly kind: "box";
      readonly x: number;
      readonly y: number;
      readonly width: number;
      readonly height: number;
      readonly radius: number;
      readonly fill: string | null;
      readonly stroke: string | null;
    };

export interface CardLayout {
  readonly height: number;
  readonly marks: ReadonlyArray<Mark>;
}

const lineHeight = (font: Font) => Math.round(font.size * 1.36);

class Page {
  readonly marks: Mark[] = [];
  y = MARGIN;

  constructor(readonly measure: Measure) {}

  lines(text: string, font: Font, width: number): ReadonlyArray<string> {
    return wrapText(text, width, (part) => this.measure(part, font));
  }

  write(
    text: string,
    x: number,
    top: number,
    font: Font,
    color: string,
    align: "left" | "right" = "left",
  ) {
    const y = top + Math.round(lineHeight(font) * 0.76);
    this.marks.push({ kind: "text", text, x, y, font, color, align });
  }

  paragraph(text: string, x: number, width: number, font: Font, color: string) {
    for (const line of this.lines(text, font, width)) {
      this.write(line, x, this.y, font, color);
      this.y += lineHeight(font);
    }
  }

  box(
    at: { x: number; y: number; width: number; height: number; radius: number },
    paint: { fill?: string; stroke?: string },
  ) {
    this.marks.push({
      kind: "box",
      ...at,
      fill: paint.fill ?? null,
      stroke: paint.stroke ?? null,
    });
  }

  framed(paint: { fill: string; stroke: string }, body: () => void) {
    const top = this.y;
    const index = this.marks.length;
    body();
    this.marks.splice(index, 0, {
      kind: "box",
      x: MARGIN,
      y: top,
      width: INNER,
      height: this.y - top,
      radius: 28,
      ...paint,
    });
  }
}

const heading = (page: Page, card: ShareCard) => {
  page.paragraph(card.election, MARGIN, INNER, { size: 38, weight: 600 }, SOFT);
  page.y += 8;
  const numberFont: Font = { size: 44, weight: 600 };
  const nameFont: Font = { size: 72, weight: 700 };
  const indent = page.measure(card.seatNumber, numberFont) + 24;
  const drop = Math.round((lineHeight(nameFont) - lineHeight(numberFont)) * 0.76);
  page.write(card.seatNumber, MARGIN, page.y + drop, numberFont, FAINT);
  page.paragraph(card.seatName, MARGIN + indent, INNER - indent, nameFont, INK);
};

const notice = (page: Page, { text, source }: ShareCardNotice) => {
  page.y += 20;
  page.framed({ fill: "#fffbeb", stroke: "#f0c78a" }, () => {
    page.y += 20;
    const width = INNER - 2 * PADDING;
    page.paragraph(text, MARGIN + PADDING, width, { size: 32, weight: 600 }, INK);
    if (source !== null) {
      page.paragraph(source, MARGIN + PADDING, width, { size: 27, weight: 400 }, SOFT);
    }
    page.y += 20;
  });
};

const nameWithTag = (page: Page, row: ShareCardRow, x: number, width: number) => {
  const font: Font = { size: 42, weight: 600 };
  page.paragraph(row.name, x, width, font, INK);
  if (row.winnerTag === null) return;
  const tagFont: Font = { size: 27, weight: 600 };
  const tagWidth = page.measure(row.winnerTag, tagFont) + 32;
  const lastLine = page.lines(row.name, font, width).at(-1) ?? "";
  const after = page.measure(lastLine, font) + 20;
  const fits = after + tagWidth <= width;
  if (!fits) page.y += 4;
  const top = fits ? page.y - lineHeight(font) + 6 : page.y;
  const left = fits ? x + after : x;
  const height = lineHeight(tagFont) + 8;
  page.box({ x: left, y: top, width: tagWidth, height, radius: 10 }, { stroke: FAINT });
  page.write(row.winnerTag, left + 16, top + 4, tagFont, INK);
  if (!fits) page.y += height + 6;
};

const candidate = (page: Page, row: ShareCardRow, figuresWidth: number, extra: number) => {
  page.y += 18 + extra / 2;
  const right = CARD_WIDTH - MARGIN - PADDING;
  const left = MARGIN + PADDING + 52;
  const top = page.y;
  page.write(row.rank, MARGIN + PADDING, top + 11, { size: 32, weight: 600 }, FAINT);
  page.write(row.votes, right, top, { size: 42, weight: 700 }, INK, "right");
  const shareTop = top + lineHeight({ size: 42, weight: 700 });
  page.write(row.share, right, shareTop, { size: 32, weight: 400 }, SOFT, "right");

  const width = right - figuresWidth - 32 - left;
  nameWithTag(page, row, left, width);
  page.paragraph(row.party, left, width, { size: 31, weight: 400 }, SOFT);
  page.y = Math.max(page.y, shareTop + lineHeight({ size: 32, weight: 400 }));

  page.y += 12;
  const track = right - left;
  const bar = { x: left, y: page.y, height: 10, radius: 5 };
  page.box({ ...bar, width: track }, { fill: "#e5e5e5" });
  if (row.barPercent > 0) {
    page.box(
      { ...bar, width: Math.max(10, (track * row.barPercent) / 100) },
      { fill: row.winnerTag === null ? "#a3a3a3" : "#404040" },
    );
  }
  page.y += 10 + 18 + extra / 2;
};

const results = (page: Page, card: ShareCard, extra: number) => {
  page.y += 28;
  const smallFont: Font = { size: 30, weight: 600 };
  if (card.shown !== null) page.write(card.shown, MARGIN, page.y, smallFont, SOFT);
  page.write(card.votesLabel, CARD_WIDTH - MARGIN - PADDING, page.y, smallFont, SOFT, "right");
  page.y += lineHeight(smallFont) + 10;

  const figuresWidth = Math.max(
    ...card.rows.flatMap((row) => [
      page.measure(row.votes, { size: 42, weight: 700 }),
      page.measure(row.share, { size: 32, weight: 400 }),
    ]),
  );
  page.framed({ fill: "#ffffff", stroke: "#dedede" }, () => {
    card.rows.forEach((row, index) => {
      if (index > 0) {
        page.box({ x: MARGIN, y: page.y, width: INNER, height: 2, radius: 0 }, { fill: "#e5e5e5" });
      }
      candidate(page, row, figuresWidth, extra);
    });
  });
};

const winningMargin = (page: Page, card: ShareCard) => {
  if (card.margin === null) return;
  page.y += 24;
  const labelFont: Font = { size: 38, weight: 600 };
  const valueFont: Font = { size: 52, weight: 700 };
  const right = CARD_WIDTH - MARGIN - PADDING;
  const drop = Math.round((lineHeight(valueFont) - lineHeight(labelFont)) * 0.76);
  page.write(card.marginLabel, MARGIN + PADDING, page.y + drop, labelFont, SOFT);
  page.write(card.margin, right, page.y, valueFont, INK, "right");
  page.y += lineHeight(valueFont);
};

const footer = (page: Page, card: ShareCard) => {
  page.y += 24;
  page.box({ x: MARGIN, y: page.y, width: INNER, height: 2, radius: 0 }, { fill: "#d4d4d4" });
  page.y += 22;
  page.paragraph(card.source, MARGIN, INNER, { size: 27, weight: 400 }, SOFT);
  page.y += 10;
  page.paragraph(card.appName, MARGIN, INNER, { size: 36, weight: 700 }, INK);
};

const place = (card: ShareCard, measure: Measure, spare: number): CardLayout => {
  const page = new Page(measure);
  const extra = Math.min(MOST_EXTRA_PER_ROW, spare / Math.max(1, card.rows.length));
  heading(page, card);
  for (const entry of card.notices) notice(page, entry);
  results(page, card, extra);
  winningMargin(page, card);
  page.y += spare - extra * card.rows.length;
  footer(page, card);
  return { height: Math.ceil(page.y + MARGIN - 16), marks: page.marks };
};

export const layOutShareCard = (card: ShareCard, measure: Measure): CardLayout => {
  const natural = place(card, measure, 0);
  return natural.height >= CARD_HEIGHT
    ? natural
    : place(card, measure, CARD_HEIGHT - natural.height);
};
