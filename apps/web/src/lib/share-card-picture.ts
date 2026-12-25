import { type ShareCard, shareCardLines } from "@team-republic/client";
import {
  CARD_WIDTH,
  type CardLayout,
  type Font,
  layOutShareCard,
  type Measure,
} from "./share-card-layout.ts";

const FONT_WAIT_MS = 5000;

const cssFont = ({ size, weight }: Font, family: string) => `${weight} ${size}px ${family}`;

const loadFonts = async (text: string, family: string) => {
  const weights = [400, 600, 700] as const;
  const loading = Promise.all(
    weights.map((weight) => document.fonts.load(cssFont({ size: 40, weight }, family), text)),
  ).catch(() => []);
  const tooSlow = new Promise((resolve) => window.setTimeout(resolve, FONT_WAIT_MS));
  await Promise.race([loading, tooSlow]);
};

const paint = (context: CanvasRenderingContext2D, layout: CardLayout, family: string) => {
  context.fillStyle = "#fafafa";
  context.fillRect(0, 0, CARD_WIDTH, layout.height);
  for (const mark of layout.marks) {
    if (mark.kind === "text") {
      context.font = cssFont(mark.font, family);
      context.textAlign = mark.align;
      context.fillStyle = mark.color;
      context.fillText(mark.text, mark.x, mark.y);
      continue;
    }
    context.beginPath();
    context.roundRect(mark.x, mark.y, mark.width, mark.height, mark.radius);
    if (mark.fill !== null) {
      context.fillStyle = mark.fill;
      context.fill();
    }
    if (mark.stroke !== null) {
      context.strokeStyle = mark.stroke;
      context.lineWidth = 2;
      context.stroke();
    }
  }
};

export const drawShareCard = async (card: ShareCard): Promise<Blob> => {
  const family = getComputedStyle(document.body).fontFamily;
  await loadFonts(shareCardLines(card).join(" "), family);
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (context === null) throw new Error("This browser cannot draw on a canvas");
  const measure: Measure = (text, font) => {
    context.font = cssFont(font, family);
    return context.measureText(text).width;
  };
  const layout = layOutShareCard(card, measure);
  canvas.width = CARD_WIDTH;
  canvas.height = layout.height;
  paint(context, layout, family);
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob === null ? reject(new Error("The canvas gave no picture")) : resolve(blob)),
      "image/png",
    );
  });
};
