import { shiftDateKey } from "./daily";
import { CONFIDENCE_TIERS, type ConfidenceId, breakEvenProbability } from "./scoring";
import type { Progress, StoredDay } from "./storage";

/**
 * The belief each tier implicitly claims: the midpoint of the range over which that tier is
 * the optimal pick, derived from the payout table rather than hardcoded. Comparing it to the
 * player's real hit rate is what produces the calibration number.
 */
export function impliedBelief(): Record<ConfidenceId, number> {
  const edges = [0, ...CONFIDENCE_TIERS.slice(1).map((tier, i) =>
    breakEvenProbability(CONFIDENCE_TIERS[i], tier),
  ), 1];

  const result = {} as Record<ConfidenceId, number>;
  CONFIDENCE_TIERS.forEach((tier, i) => {
    result[tier.id] = (edges[i] + edges[i + 1]) / 2;
  });
  return result;
}

export interface TierRecord {
  attempts: number;
  hits: number;
  hitRate: number;
  implied: number;
}

export interface Stats {
  played: number;
  streak: number;
  bestStreak: number;
  bestScore: number;
  averageScore: number;
  byTier: Record<ConfidenceId, TierRecord>;
  /** Positive means the player claims more certainty than their results support. */
  overconfidence: number;
  /** 0–100, where 100 means stated confidence matched outcomes exactly. */
  calibration: number;
}

export function dayScore(day: StoredDay): number {
  return day.rounds.reduce((total, round) => total + round.points, 0);
}

/** Counts back from today, tolerating a day in progress but not a skipped one. */
export function currentStreak(progress: Progress, todayKey: string): number {
  let streak = 0;
  let cursor = progress.days[todayKey]?.complete ? todayKey : shiftDateKey(todayKey, -1);

  while (progress.days[cursor]?.complete) {
    streak++;
    cursor = shiftDateKey(cursor, -1);
  }
  return streak;
}

function longestStreak(progress: Progress): number {
  const keys = Object.values(progress.days)
    .filter((day) => day.complete)
    .map((day) => day.dateKey)
    .sort();

  let best = 0;
  let run = 0;
  let previous: string | null = null;

  for (const key of keys) {
    run = previous && shiftDateKey(previous, 1) === key ? run + 1 : 1;
    best = Math.max(best, run);
    previous = key;
  }
  return best;
}

export function computeStats(progress: Progress, todayKey: string): Stats {
  const complete = Object.values(progress.days).filter((day) => day.complete);
  const implied = impliedBelief();

  const byTier = {} as Record<ConfidenceId, TierRecord>;
  for (const tier of CONFIDENCE_TIERS) {
    byTier[tier.id] = { attempts: 0, hits: 0, hitRate: 0, implied: implied[tier.id] };
  }

  for (const day of complete) {
    for (const round of day.rounds) {
      const record = byTier[round.confidence];
      if (!record) continue;
      record.attempts++;
      if (round.tile !== "miss") record.hits++;
    }
  }

  let weightedGap = 0;
  let totalAttempts = 0;
  for (const tier of CONFIDENCE_TIERS) {
    const record = byTier[tier.id];
    if (record.attempts === 0) continue;
    record.hitRate = record.hits / record.attempts;
    weightedGap += record.attempts * (record.implied - record.hitRate);
    totalAttempts += record.attempts;
  }

  const overconfidence = totalAttempts > 0 ? weightedGap / totalAttempts : 0;
  const scores = complete.map(dayScore);

  return {
    played: complete.length,
    streak: currentStreak(progress, todayKey),
    bestStreak: longestStreak(progress),
    bestScore: scores.length ? Math.max(...scores) : 0,
    averageScore: scores.length
      ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
      : 0,
    byTier,
    overconfidence,
    calibration: Math.round((1 - Math.min(1, Math.abs(overconfidence))) * 100),
  };
}
