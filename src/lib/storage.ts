import { type ConfidenceId, type TileId } from "./scoring";

const STORAGE_KEY = "hindsight:v1";

export interface StoredRound {
  itemId: string;
  guess: number;
  actual: number;
  confidence: ConfidenceId;
  error: number;
  points: number;
  tile: TileId;
}

export interface StoredDay {
  dateKey: string;
  number: number;
  rounds: StoredRound[];
  /** True once every round has been played. */
  complete: boolean;
}

export interface Progress {
  version: 1;
  days: Record<string, StoredDay>;
}

export const EMPTY_PROGRESS: Progress = { version: 1, days: {} };

/**
 * Phase 0 keeps everything on the device, so a parse failure must never be fatal — a
 * corrupt entry would otherwise lock the player out of the game permanently.
 */
export function loadProgress(): Progress {
  if (typeof window === "undefined") return EMPTY_PROGRESS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_PROGRESS;
    const parsed = JSON.parse(raw) as Progress;
    if (parsed?.version !== 1 || typeof parsed.days !== "object") return EMPTY_PROGRESS;
    return parsed;
  } catch {
    return EMPTY_PROGRESS;
  }
}

export function saveProgress(progress: Progress): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Private browsing or a full quota. The session still plays, it just won't persist.
  }
}

export function upsertDay(progress: Progress, day: StoredDay): Progress {
  return { ...progress, days: { ...progress.days, [day.dateKey]: day } };
}
