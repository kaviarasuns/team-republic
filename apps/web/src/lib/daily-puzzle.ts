export const SEAT_COUNT = 234;

const DAY_MS = 86_400_000;
const INDIA_OFFSET_MS = 5.5 * 3_600_000;
const DAY_BEFORE_FIRST = Date.UTC(2026, 11, 25) / DAY_MS;
const SHUFFLE_SEED = 234;

const seededRandom = (seed: number) => {
  let state = seed;
  return (): number => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296;
  };
};

const shuffledSeats = (): ReadonlyArray<number> => {
  const random = seededRandom(SHUFFLE_SEED);
  const rest = Array.from({ length: SEAT_COUNT }, (_, index) => index + 1);
  const order: number[] = [];
  while (rest.length > 0) order.push(...rest.splice(Math.floor(random() * rest.length), 1));
  return order;
};

const ORDER = shuffledSeats();

export const puzzleDay = (now: number): number =>
  Math.floor((now + INDIA_OFFSET_MS) / DAY_MS) - DAY_BEFORE_FIRST;

export const puzzleDate = (day: number): string =>
  new Date((day + DAY_BEFORE_FIRST) * DAY_MS).toISOString();

export const msToNextPuzzle = (now: number): number => DAY_MS - ((now + INDIA_OFFSET_MS) % DAY_MS);

export const seatOfDay = (day: number): number => ORDER.at((day - 1) % SEAT_COUNT) ?? 1;
