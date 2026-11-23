export type ConfidenceId = "hunch" | "sure" | "locked";

export interface ConfidenceTier {
  id: ConfidenceId;
  label: string;
  multiplier: number;
  /** Deducted instead of scoring when the guess falls outside every scoring band. */
  penalty: number;
  blurb: string;
  glyph: string;
}

/**
 * Penalty gaps (20, 40) must grow faster than multiplier gaps (1, 1), otherwise every
 * tier shares one break-even probability and the middle tier becomes unpickable.
 * See scoring.test.ts — the invariant is enforced there, not by convention.
 */
export const CONFIDENCE_TIERS: readonly ConfidenceTier[] = [
  {
    id: "hunch",
    label: "Hunch",
    multiplier: 1,
    penalty: 0,
    blurb: "Little more than a shrug",
    glyph: "○",
  },
  {
    id: "sure",
    label: "Pretty Sure",
    multiplier: 2,
    penalty: 20,
    blurb: "I know roughly when",
    glyph: "◐",
  },
  {
    id: "locked",
    label: "Locked In",
    multiplier: 3,
    penalty: 60,
    blurb: "I would bet on this",
    glyph: "●",
  },
];

export function confidenceTier(id: ConfidenceId): ConfidenceTier {
  const tier = CONFIDENCE_TIERS.find((t) => t.id === id);
  if (!tier) throw new Error(`Unknown confidence tier: ${id}`);
  return tier;
}

export type TileId = "exact" | "close" | "near" | "miss";

export interface AccuracyBand {
  /** Inclusive upper bound on absolute error, in years. */
  maxError: number;
  label: string;
  base: number;
  tile: TileId;
}

/**
 * The decay is deliberately gradual. On a 126-year timeline, landing three years out is a
 * good guess, and an earlier curve paid it a fifth of a perfect answer, which read as
 * failure. Each step now costs 15–20 points instead of falling off a cliff after two years.
 * scoring.test.ts enforces the gentleness so a future retune cannot quietly restore it.
 */
export const ACCURACY_BANDS: readonly AccuracyBand[] = [
  { maxError: 0, label: "Dead on", base: 100, tile: "exact" },
  { maxError: 1, label: "One year out", base: 80, tile: "close" },
  { maxError: 2, label: "Two years out", base: 65, tile: "close" },
  { maxError: 3, label: "Three years out", base: 50, tile: "close" },
  { maxError: 5, label: "Warm", base: 35, tile: "near" },
  { maxError: 10, label: "Cold", base: 15, tile: "near" },
  { maxError: Number.POSITIVE_INFINITY, label: "Miss", base: 0, tile: "miss" },
];

/**
 * True when a band covers exactly one year, so its label ("Two years out") already names the
 * error and the reveal should not repeat it. Derived from the table rather than hardcoded,
 * so adding a band cannot desync the wording.
 */
export function bandNamesError(band: AccuracyBand): boolean {
  const index = ACCURACY_BANDS.indexOf(band);
  if (index <= 0) return true;
  return band.maxError - ACCURACY_BANDS[index - 1].maxError === 1;
}

/** Green, amber, neutral, red: a scale, so "barely scored" never looks like "missed". */
export const TILE_EMOJI: Record<TileId, string> = {
  exact: "🟩",
  close: "🟨",
  near: "⬜",
  miss: "🟥",
};

/** Highest base available, used as the reference payout in break-even math. */
export const MAX_BASE = 100;
export const ROUNDS_PER_PUZZLE = 5;
export const MAX_PUZZLE_SCORE = ROUNDS_PER_PUZZLE * MAX_BASE * 3;

export interface RoundScore {
  error: number;
  band: AccuracyBand;
  base: number;
  multiplier: number;
  penalty: number;
  points: number;
  isMiss: boolean;
}

export function bandForError(error: number): AccuracyBand {
  const band = ACCURACY_BANDS.find((b) => error <= b.maxError);
  if (!band) throw new Error(`No band matched error ${error}`);
  return band;
}

export function scoreRound(
  guessYear: number,
  actualYear: number,
  confidenceId: ConfidenceId,
): RoundScore {
  const error = Math.abs(guessYear - actualYear);
  const band = bandForError(error);
  const tier = confidenceTier(confidenceId);
  const isMiss = band.base === 0;

  // Negating a zero penalty yields -0, which formats as "-0" in the UI.
  const points = isMiss
    ? tier.penalty > 0
      ? -tier.penalty
      : 0
    : band.base * tier.multiplier;

  return {
    error,
    band,
    base: band.base,
    multiplier: tier.multiplier,
    penalty: tier.penalty,
    points,
    isMiss,
  };
}

/**
 * The subjective hit probability at which upgrading from `from` to `to` becomes
 * worthwhile, given an expected payout of `base` on a hit.
 *
 * Expected value of a tier is `p * base * multiplier - (1 - p) * penalty`. Setting the
 * two equal and solving for p gives the expression below.
 */
export function breakEvenProbability(
  from: ConfidenceTier,
  to: ConfidenceTier,
  base = MAX_BASE * 0.6,
): number {
  const deltaPenalty = to.penalty - from.penalty;
  const deltaMultiplier = to.multiplier - from.multiplier;
  return deltaPenalty / (deltaPenalty + base * deltaMultiplier);
}

export function expectedValue(
  tier: ConfidenceTier,
  hitProbability: number,
  base = MAX_BASE * 0.6,
): number {
  return hitProbability * base * tier.multiplier - (1 - hitProbability) * tier.penalty;
}
