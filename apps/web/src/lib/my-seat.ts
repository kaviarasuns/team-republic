import { useSyncExternalStore } from "react";
import { readStored, removeStored, writeStored } from "./device-storage.ts";

const STORAGE_KEY = "team-republic-my-seat";

const listeners = new Set<() => void>();

let keptForThisVisit: string | null = null;

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
};

const changed = () => {
  for (const listener of listeners) listener();
};

export const parseSeatNumber = (stored: string | null): number | null =>
  stored !== null && /^[1-9]\d*$/.test(stored) ? Number(stored) : null;

export const saveMySeat = (seat: number): void => {
  const value = String(seat);
  keptForThisVisit = writeStored(STORAGE_KEY, value) ? null : value;
  changed();
};

export const forgetMySeat = (): void => {
  removeStored(STORAGE_KEY);
  keptForThisVisit = null;
  changed();
};

export const isMySeatStored = (): boolean => keptForThisVisit === null;

export const useMySeat = (): number | null =>
  parseSeatNumber(
    useSyncExternalStore(subscribe, () => keptForThisVisit ?? readStored(STORAGE_KEY)),
  );
