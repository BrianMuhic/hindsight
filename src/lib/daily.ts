import { ITEMS, type Item, itemDecade, itemGroup, itemYear } from "@/content/items";
import { ROUNDS_PER_PUZZLE } from "./scoring";

/** Fixed timeline bounds. A per-item range would be fairer but would leak the answer. */
export const MIN_YEAR = 1900;
export const MAX_YEAR = 2025;

/** The local calendar date that is puzzle #1. */
export const EPOCH_DATE_KEY = "2026-11-22";

const DIFFICULTY_ORDER = { easy: 0, medium: 1, hard: 2 } as const;

export interface Puzzle {
  dateKey: string;
  number: number;
  rounds: readonly Item[];
}

/** Local-calendar date key. Players get "today" on their own clock, as Wordle does. */
export function localDateKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** Noon UTC, so day arithmetic is immune to time zones and DST. */
function dateKeyToUtcNoon(dateKey: string): number {
  return Date.parse(`${dateKey}T12:00:00Z`);
}

export function daysBetween(fromKey: string, toKey: string): number {
  const ms = dateKeyToUtcNoon(toKey) - dateKeyToUtcNoon(fromKey);
  return Math.round(ms / 86_400_000);
}

export function shiftDateKey(dateKey: string, days: number): string {
  const shifted = new Date(dateKeyToUtcNoon(dateKey) + days * 86_400_000);
  return `${shifted.getUTCFullYear()}-${`${shifted.getUTCMonth() + 1}`.padStart(2, "0")}-${`${shifted.getUTCDate()}`.padStart(2, "0")}`;
}

export function puzzleNumberFor(dateKey: string): number {
  return daysBetween(EPOCH_DATE_KEY, dateKey) + 1;
}

/** Deterministic PRNG so every player sees the same ordering without a server. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** One fixed shuffle of the pool, so consecutive days are not chronological. */
const SHUFFLED_POOL: readonly Item[] = (() => {
  const random = mulberry32(0x48494e44); // "HIND"
  const pool = [...ITEMS];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool;
})();

/** Whole days only, so an item is never half-used at a cycle boundary. */
export const DAYS_PER_CYCLE = Math.floor(SHUFFLED_POOL.length / ROUNDS_PER_PUZZLE);

/**
 * Lays out one full pass over the pool as a flat run of days, consuming each item exactly
 * once. Building the whole cycle up front is what guarantees no repeats: picking each day
 * independently from an index window lets a day whose constraints forced it to reach forward
 * collide with the next day's window, which showed up in testing as the same headline two
 * days running.
 *
 * Within a day: never two items from the same decade, and never two from the same paper. A
 * repeated decade is a tell that narrows the other rounds, and a repeated masthead makes the
 * day read as a themed set rather than a spread of history. Both constraints relax rather
 * than leave a day short.
 */
function assembleCycle(rotation: number): readonly Item[] {
  const remaining = [
    ...SHUFFLED_POOL.slice(rotation),
    ...SHUFFLED_POOL.slice(0, rotation),
  ];
  const schedule: Item[] = [];

  while (remaining.length >= ROUNDS_PER_PUZZLE) {
    const day: Item[] = [];
    const decades = new Set<number>();
    const groups = new Set<string>();

    /**
     * Prefer the decade with the most items still left in the pool. First-match packing
     * stranded two 1990s headlines on the last day of every cycle once rounds went to five;
     * burning down the tallest pile first keeps the leftover span wide enough for a full day.
     */
    const take = (accept: (item: Item) => boolean) => {
      while (day.length < ROUNDS_PER_PUZZLE) {
        const decadeCounts = new Map<number, number>();
        for (const item of remaining) {
          if (!accept(item)) continue;
          const decade = itemDecade(item);
          decadeCounts.set(decade, (decadeCounts.get(decade) ?? 0) + 1);
        }

        let bestIndex = -1;
        let bestCount = -1;
        for (let i = 0; i < remaining.length; i++) {
          const candidate = remaining[i];
          if (!accept(candidate)) continue;
          const count = decadeCounts.get(itemDecade(candidate)) ?? 0;
          if (count > bestCount) {
            bestCount = count;
            bestIndex = i;
          }
        }
        if (bestIndex < 0) break;

        const chosen = remaining.splice(bestIndex, 1)[0];
        day.push(chosen);
        decades.add(itemDecade(chosen));
        groups.add(itemGroup(chosen));
      }
    };

    take((item) => !decades.has(itemDecade(item)) && !groups.has(itemGroup(item)));
    take((item) => !groups.has(itemGroup(item)));
    take(() => true);

    if (day.length < ROUNDS_PER_PUZZLE) break;

    day.sort(
      (a, b) =>
        DIFFICULTY_ORDER[a.difficulty] - DIFFICULTY_ORDER[b.difficulty] ||
        itemYear(a) - itemYear(b),
    );
    schedule.push(...day);
  }

  return schedule;
}

/**
 * Each cycle is rotated by the remainder the previous one could not fill, so the handful of
 * items that sit out a cycle are different ones each time.
 */
const LEFTOVER = SHUFFLED_POOL.length % ROUNDS_PER_PUZZLE;
const cycleCache = new Map<number, readonly Item[]>();

function cycleSchedule(cycle: number): readonly Item[] {
  const rotation =
    LEFTOVER === 0
      ? 0
      : ((cycle * LEFTOVER) % SHUFFLED_POOL.length + SHUFFLED_POOL.length) %
        SHUFFLED_POOL.length;

  let schedule = cycleCache.get(rotation);
  if (!schedule) {
    schedule = assembleCycle(rotation);
    cycleCache.set(rotation, schedule);
  }
  return schedule;
}

/**
 * Manual day overrides. Used when the algorithmic set for a date needs to be replaced
 * without reshuffling the whole pool (e.g. moving a mid-day set to tomorrow).
 *
 * 2026-11-23: the set that landed on puzzle #1 after the verified-pool schedule settled —
 * pin it as tomorrow so that lineup gets a clean calendar day.
 */
const PINNED_BY_DATE: Record<string, readonly string[]> = {
  "2026-11-23": [
    "three-mile-island-news",
    "apple-macintosh",
    "thatcher-resigns",
    "usain-bolt-beijing",
    "snapchat-spectacles",
  ],
};

export function isPinnedDate(dateKey: string): boolean {
  return Object.prototype.hasOwnProperty.call(PINNED_BY_DATE, dateKey);
}

function roundsFromIds(ids: readonly string[]): Item[] {
  const byId = new Map(ITEMS.map((item) => [item.id, item]));
  return ids.map((id) => {
    const item = byId.get(id);
    if (!item) throw new Error(`Unknown pinned item id: ${id}`);
    return item;
  });
}

export function buildPuzzle(dateKey: string): Puzzle {
  const number = puzzleNumberFor(dateKey);
  const pinned = PINNED_BY_DATE[dateKey];
  if (pinned) {
    return { dateKey, number, rounds: roundsFromIds(pinned) };
  }

  const dayIndex = number - 1;

  // Floor division, so dates before the epoch still land inside a cycle.
  const cycle = Math.floor(dayIndex / DAYS_PER_CYCLE);
  const dayInCycle = dayIndex - cycle * DAYS_PER_CYCLE;

  const schedule = cycleSchedule(cycle);
  const offset = dayInCycle * ROUNDS_PER_PUZZLE;

  return {
    dateKey,
    number,
    rounds: schedule.slice(offset, offset + ROUNDS_PER_PUZZLE),
  };
}

/** Milliseconds until the player's local midnight. */
export function msUntilRollover(now = new Date()): number {
  const midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0);
  return midnight.getTime() - now.getTime();
}

export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  return [hours, minutes, seconds].map((n) => `${n}`.padStart(2, "0")).join(":");
}
