const RESERVATION_MARK = /\s*\((?:தனி|ப\.கு\.|SC|ST)\)$/u;

export const tamilSeatName = (printed: string): string => printed.replace(RESERVATION_MARK, "");
