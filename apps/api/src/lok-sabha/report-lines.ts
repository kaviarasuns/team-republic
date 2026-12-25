import type { Reservation } from "../ingest/constituency-name.ts";
import type { ParsedParty } from "../ingest/parse-parties.ts";

export const NOTA = "NOTA";
export const INDEPENDENT = "IND";

export interface Cited {
  readonly sheet: string | null;
  readonly row: number;
  readonly page: number | null;
}

export interface SeatLine extends Cited {
  readonly number: number;
  readonly name: string;
  readonly reservation: Reservation;
  readonly electors: number;
  readonly validVotes: number | null;
  readonly polledVotes: number | null;
}

export interface ResultLine extends Cited {
  readonly seat: string;
  readonly name: string;
  readonly party: string;
  readonly symbol: string | null;
  readonly sex: string | null;
  readonly age: number | null;
  readonly category: string | null;
  readonly general: number | null;
  readonly postal: number | null;
  readonly total: number;
}

export interface WinnerLine {
  readonly seat: string;
  readonly winner: string;
  readonly party: string;
  readonly votes: number | null;
  readonly runnerUpVotes: number | null;
  readonly margin: number | null;
}

export interface SegmentLine extends Cited {
  readonly seatNumber: number;
  readonly acNumber: number;
  readonly acName: string;
  readonly electors: number | null;
  readonly nota: number | null;
  readonly candidate: string;
  readonly party: string;
  readonly votes: number;
}

export interface UnlistedParty extends Cited {
  readonly name: string;
}

export interface LokSabhaReports {
  readonly seats: readonly SeatLine[];
  readonly results: readonly ResultLine[];
  readonly winners: readonly WinnerLine[];
  readonly segments: readonly SegmentLine[];
  readonly parties: readonly ParsedParty[];
  readonly unlistedParties: readonly UnlistedParty[];
  readonly seatsWithoutWinnerLine: readonly number[];
}

export const isNotaLine = (line: ResultLine) => line.party === NOTA;

export const nameKey = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, "");
