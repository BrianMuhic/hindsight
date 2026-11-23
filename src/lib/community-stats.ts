/**
 * Once this many people have finished the day, Summary switches from
 * "You beat 47 of 62 players" to a percentage.
 */
export const DAY_COMPARE_PCT_THRESHOLD = 10;

export type Histogram = Record<string, number>;

export function emptyHistogram(): Histogram {
  return {};
}

export function incrementHistogram(
  histogram: Histogram,
  key: number | string,
  by = 1,
): Histogram {
  const next = { ...histogram };
  const id = String(key);
  next[id] = (next[id] ?? 0) + by;
  return next;
}

export function histogramTotal(histogram: Histogram): number {
  let total = 0;
  for (const count of Object.values(histogram)) {
    total += count;
  }
  return total;
}

/**
 * Share of guesses with a strictly larger absolute error than yours.
 * Returns null only when nobody has guessed yet.
 */
export function roundBeatPct(
  guessHistogram: Histogram,
  guess: number,
  actual: number,
): number | null {
  const total = histogramTotal(guessHistogram);
  if (total < 1) return null;

  const myError = Math.abs(guess - actual);
  let worse = 0;
  for (const [year, count] of Object.entries(guessHistogram)) {
    if (Math.abs(Number(year) - actual) > myError) worse += count;
  }
  return worse / total;
}

/** Share of guesses within two years of the true year. */
export function withinTwoYearsPct(
  guessHistogram: Histogram,
  actual: number,
): number | null {
  const total = histogramTotal(guessHistogram);
  if (total < 1) return null;

  let close = 0;
  for (const [year, count] of Object.entries(guessHistogram)) {
    if (Math.abs(Number(year) - actual) <= 2) close += count;
  }
  return close / total;
}

/**
 * How many other completed scores are strictly below yours.
 * sampleSize includes you once the histogram has been updated.
 */
export function dayBeatStats(
  scoreHistogram: Histogram,
  dayScore: number,
): { beatCount: number; sampleSize: number; beatPct: number | null } {
  const sampleSize = histogramTotal(scoreHistogram);

  let beatCount = 0;
  for (const [score, count] of Object.entries(scoreHistogram)) {
    if (Number(score) < dayScore) beatCount += count;
  }

  const others = sampleSize - 1;
  return {
    beatCount,
    sampleSize,
    beatPct: others > 0 ? beatCount / others : null,
  };
}

export function formatPct(fraction: number): string {
  return `${Math.round(fraction * 100)}%`;
}

export function formatRoundComparison(
  beatPct: number | null,
  withinTwoYearsPctValue: number | null,
): string | null {
  if (beatPct === null || withinTwoYearsPctValue === null) return null;
  return `${formatPct(withinTwoYearsPctValue)} guessed within 2 years · You beat ${formatPct(beatPct)}.`;
}

export function formatDayComparison(
  beatCount: number | null,
  sampleSize: number,
  beatPct: number | null = null,
): string | null {
  if (beatCount === null || sampleSize < 1) return null;
  if (sampleSize < 2) return "You\u2019re the first to finish today";

  const others = sampleSize - 1;
  if (sampleSize >= DAY_COMPARE_PCT_THRESHOLD && beatPct !== null) {
    return `You beat ${formatPct(beatPct)} of players`;
  }
  return `You beat ${beatCount} of ${others} players`;
}
