/**
 * Reads the affidavit links on a candidate's ECI affidavit portal profile
 * (`/show-profile/…`). The page also prints the candidate's address and
 * family names; this parser never reads them.
 *
 * Each affidavit block holds a hidden `pdfUrl<id>` input with an encrypted
 * token. The portal's own "Download" button posts to a download counter and
 * then opens `/affidavit-pdf-download/<token>`; we open that URL directly and
 * do not touch the counter. Counter affidavits (filed by someone else about
 * the candidate) are counted but not read.
 */
import { AFFIDAVIT_ORIGIN, decodeHtml } from "../photos/eci-affidavit-listing.ts";

export interface ProfileAffidavit {
  /** The portal's numeric affidavit id, stable across visits. */
  readonly affidavitId: string;
  /** The block heading: "Affidavit", "Affidavit 1", "Affidavit 2", ... */
  readonly label: string;
  /** Direct link to the PDF. The token inside may differ on each visit. */
  readonly pdfUrl: string;
  /** "Affidavit Uploaded On" as an ISO timestamp (IST), or null when unreadable. */
  readonly uploadedAt: string | null;
}

export interface ProfilePage {
  readonly affidavits: ReadonlyArray<ProfileAffidavit>;
  readonly counterAffidavits: number;
}

const MONTHS = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
];

/** "4th April, 2026 20:32:52" → "2026-04-04T20:32:52+05:30". */
export const parseUploadedOn = (text: string): string | null => {
  const match =
    /^(\d{1,2})(?:st|nd|rd|th)?\s+([a-z]+),?\s+(\d{4})\s+(\d{2}):(\d{2}):(\d{2})$/i.exec(
      text.trim(),
    );
  if (match === null) return null;
  const month = MONTHS.indexOf(match[2]!.toLowerCase());
  if (month === -1) return null;
  const pad = (value: string | number) => String(value).padStart(2, "0");
  return `${match[3]}-${pad(month + 1)}-${pad(match[1]!)}T${match[4]}:${match[5]}:${match[6]}+05:30`;
};

/** Laravel encrypted payloads are base64 JSON: letters, digits, `+/=` only. */
const TOKEN = /^[A-Za-z0-9+/=]{20,4000}$/;

export const affidavitPdfUrl = (token: string): string =>
  `${AFFIDAVIT_ORIGIN}/affidavit-pdf-download/${token}`;

export const parseProfilePage = (html: string): ProfilePage => {
  const affidavits: ProfileAffidavit[] = [];
  const inputs = [...html.matchAll(/<input[^>]*value="([^"]*)"[^>]*id="pdfUrl(\d+)"[^>]*>/gi)];
  for (const [index, input] of inputs.entries()) {
    const token = decodeHtml(input[1]!).trim();
    const affidavitId = input[2]!;
    if (!TOKEN.test(token)) continue;
    const end = inputs[index + 1]?.index ?? html.length;
    const block = html.slice(input.index, end);
    if (!new RegExp(`data-affidavit-id="${affidavitId}"`).test(block)) continue;
    const label = /<h4>([^<]*)<\/h4>/i.exec(block)?.[1]?.replace(/\s+/g, " ").trim() ?? "";
    const uploaded = /Uploaded On:\s*<\/strong><\/span>\s*<span>([^<]*)<\/span>/i.exec(block);
    affidavits.push({
      affidavitId,
      label: label === "" ? "Affidavit" : label,
      pdfUrl: affidavitPdfUrl(token),
      uploadedAt: uploaded === null ? null : parseUploadedOn(uploaded[1]!),
    });
  }
  const counterAffidavits = new Set(
    [...html.matchAll(/data-counter-id="(\d+)"/gi)].map((match) => match[1]),
  ).size;
  return { affidavits, counterAffidavits };
};

/**
 * The affidavit to read when a profile lists several (one per nomination
 * set, or a revised one): the latest upload, then the highest portal id.
 */
export const latestAffidavit = (
  affidavits: ReadonlyArray<ProfileAffidavit>,
): ProfileAffidavit | null => {
  let best: ProfileAffidavit | null = null;
  for (const affidavit of affidavits) {
    if (best === null) {
      best = affidavit;
      continue;
    }
    const a = affidavit.uploadedAt ?? "";
    const b = best.uploadedAt ?? "";
    if (a > b || (a === b && Number(affidavit.affidavitId) > Number(best.affidavitId))) {
      best = affidavit;
    }
  }
  return best;
};
