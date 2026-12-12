import { labels, type Locale } from "@team-republic/client";
import type { Reservation } from "@team-republic/contracts";

export const reservationLabel = (reservation: Reservation | null, locale: Locale): string | null =>
  reservation === null ? null : labels[locale].reserved[reservation];
