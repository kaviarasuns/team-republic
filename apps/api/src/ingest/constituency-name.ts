export type Reservation = "GEN" | "SC" | "ST";

export const isReservation = (value: string): value is Reservation =>
  value === "GEN" || value === "SC" || value === "ST";

const SUFFIX = /^(\S(?:.*\S)?)\s*\((SC|ST)\)$/;

export const splitReservationSuffix = (
  printed: string,
): { readonly name: string; readonly reservation: Reservation | null } => {
  const match = SUFFIX.exec(printed);
  if (match === null) return { name: printed, reservation: null };
  const name = match[1] ?? "";
  const reservation = match[2] ?? "";
  if (name === "" || !isReservation(reservation)) return { name: printed, reservation: null };
  return { name, reservation };
};
