import type { ShareCard, ShareCardRow } from "@team-republic/client";
import { describe, expect, it } from "vitest";
import {
  CARD_HEIGHT,
  CARD_WIDTH,
  type CardLayout,
  layOutShareCard,
  type Mark,
  type Measure,
} from "../src/lib/share-card-layout.ts";
import { wrapText } from "../src/lib/wrap-text.ts";

const byLength = (text: string) => text.length;

describe("wrapText", () => {
  it("fills a line before it starts the next", () => {
    expect(wrapText("one two three four", 9, byLength)).toEqual(["one two", "three", "four"]);
  });

  it("breaks after a hyphen and before a bracket when a word does not fit", () => {
    expect(wrapText("CHEPAUK-THIRUVALLIKENI", 15, byLength)).toEqual([
      "CHEPAUK-",
      "THIRUVALLIKENI",
    ]);
    expect(wrapText("KAZHAGAM(JANAKI)", 10, byLength)).toEqual(["KAZHAGAM", "(JANAKI)"]);
  });

  it("keeps a hyphen or bracket in place when the word fits", () => {
    expect(wrapText("SAMPLE-NAGAR (EAST)", 40, byLength)).toEqual(["SAMPLE-NAGAR (EAST)"]);
  });

  it("splits a very long word without losing a letter or parting a Tamil vowel sign", () => {
    const word = "திருவல்லிக்கேணிதிருச்சிராப்பள்ளி";
    const lines = wrapText(word, 5, byLength);
    expect(lines.join("")).toBe(word);
    expect(lines.length).toBeGreaterThan(1);
    for (const line of lines) expect(line).not.toMatch(/^\p{M}/u);
  });

  it("gives no line for empty text", () => {
    expect(wrapText("  ", 5, byLength)).toEqual([]);
  });
});

const measure: Measure = (text, font) => text.length * font.size * 0.6;

const row = (rank: number, changes: Partial<ShareCardRow> = {}): ShareCardRow => ({
  rank: String(rank),
  name: `Candidate ${rank}`,
  party: "SPA · Sample Party",
  votes: "1,23,456",
  share: "40.50%",
  barPercent: 40.5,
  winnerTag: rank === 1 ? "Winner" : null,
  ...changes,
});
const card = (changes: Partial<ShareCard> = {}): ShareCard => ({
  election: "Sample election 2026",
  seatNumber: "13",
  seatName: "Sample Nagar",
  notices: [],
  shown: "Top 4 of 9 candidates",
  votesLabel: "Votes",
  shareLabel: "Vote share",
  rows: [1, 2, 3, 4].map((rank) => row(rank)),
  marginLabel: "Margin",
  margin: "1,234",
  source: "Source: Sample Commission, Sample report",
  appName: "Team Republic",
  ...changes,
});

const textMarks = (layout: CardLayout) =>
  layout.marks.filter((mark): mark is Extract<Mark, { kind: "text" }> => mark.kind === "text");

const expectInside = (layout: CardLayout) => {
  for (const mark of textMarks(layout)) {
    const width = measure(mark.text, mark.font);
    const left = mark.align === "left" ? mark.x : mark.x - width;
    expect(left).toBeGreaterThanOrEqual(0);
    expect(left + width).toBeLessThanOrEqual(CARD_WIDTH);
    expect(mark.y).toBeLessThan(layout.height);
  }
};

describe("layOutShareCard", () => {
  it("is one portrait size, with two candidates or four", () => {
    for (const count of [1, 2, 4]) {
      const layout = layOutShareCard(card({ rows: card().rows.slice(0, count) }), measure);
      expect(layout.height).toBe(CARD_HEIGHT);
      expectInside(layout);
    }
  });

  it("grows, and cuts nothing, when names and notices are long", () => {
    const long = "ALIAS-SAMPLE LONGNAME ".repeat(5).trim();
    const layout = layOutShareCard(
      card({
        seatName: long,
        notices: [{ text: long, source: long }],
        rows: [1, 2, 3, 4].map((rank) => row(rank, { name: long, party: long })),
      }),
      measure,
    );
    expect(layout.height).toBeGreaterThan(CARD_HEIGHT);
    expectInside(layout);
    const drawn = textMarks(layout)
      .map((mark) => mark.text)
      .join("")
      .replaceAll(" ", "");
    expect(drawn.split(long.replaceAll(" ", ""))).toHaveLength(1 + 1 + 2 + 8);
  });
});
