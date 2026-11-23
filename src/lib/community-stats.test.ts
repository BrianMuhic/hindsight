import { describe, expect, it } from "vitest";
import {
  DAY_COMPARE_PCT_THRESHOLD,
  dayBeatStats,
  formatDayComparison,
  formatRoundComparison,
  histogramTotal,
  incrementHistogram,
  roundBeatPct,
  withinTwoYearsPct,
} from "./community-stats";

function fillGuesses(
  entries: Array<[number, number]>,
): Record<string, number> {
  return entries.reduce(
    (hist, [year, count]) => incrementHistogram(hist, year, count),
    {} as Record<string, number>,
  );
}

describe("incrementHistogram", () => {
  it("adds and accumulates counts", () => {
    let hist = incrementHistogram({}, 1969);
    hist = incrementHistogram(hist, 1969, 2);
    hist = incrementHistogram(hist, 1970);
    expect(hist).toEqual({ "1969": 3, "1970": 1 });
    expect(histogramTotal(hist)).toBe(4);
  });
});

describe("roundBeatPct / withinTwoYearsPct", () => {
  const actual = 1969;

  it("returns values for small samples", () => {
    const hist = fillGuesses([[1969, 1]]);
    expect(roundBeatPct(hist, 1969, actual)).toBe(0);
    expect(withinTwoYearsPct(hist, actual)).toBe(1);
  });

  it("counts strictly worse errors as beaten", () => {
    const hist = fillGuesses([
      [1969, 5],
      [1970, 3],
      [1979, 2],
    ]);
    expect(roundBeatPct(hist, 1969, actual)).toBe(0.5);
    expect(roundBeatPct(hist, 1970, actual)).toBe(0.2);
    expect(withinTwoYearsPct(hist, actual)).toBe(0.8);
  });
});

describe("dayBeatStats", () => {
  it("returns counts even for a tiny sample", () => {
    const hist = fillGuesses([
      [100, 1],
      [500, 1],
    ]);
    const result = dayBeatStats(hist, 500);
    expect(result.sampleSize).toBe(2);
    expect(result.beatCount).toBe(1);
    expect(result.beatPct).toBe(1);
    expect(result.rank).toBe(1);
  });

  it("counts scores strictly below yours", () => {
    const hist = fillGuesses([
      [100, 5],
      [200, 3],
      [400, 2],
    ]);
    const result = dayBeatStats(hist, 400);
    expect(result.sampleSize).toBe(10);
    expect(result.beatCount).toBe(8);
    expect(result.beatPct).toBeCloseTo(8 / 9);
    expect(result.rank).toBe(1);
  });

  it("ranks behind anyone with a higher score", () => {
    const hist = fillGuesses([
      [100, 2],
      [300, 1],
      [500, 3],
    ]);
    const result = dayBeatStats(hist, 300);
    expect(result.rank).toBe(4);
    expect(result.sampleSize).toBe(6);
  });
});

describe("formatters", () => {
  it("formats round copy with percentages", () => {
    expect(formatRoundComparison(0.68, 0.31)).toBe(
      "31% guessed within 2 years · You beat 68%.",
    );
  });

  it("formats day copy as rank while the base is small", () => {
    expect(formatDayComparison(3, 5, 3 / 4, 2)).toBe("You were 2 out of 5");
    expect(formatDayComparison(0, 1, null, 1)).toBe(
      "You\u2019re the first to finish today",
    );
  });

  it("switches day copy to a percentage past the threshold", () => {
    const sampleSize = DAY_COMPARE_PCT_THRESHOLD;
    const beatCount = 40;
    const beatPct = beatCount / (sampleSize - 1);
    expect(formatDayComparison(beatCount, sampleSize, beatPct)).toBe(
      `You beat ${Math.round(beatPct * 100)}% of players`,
    );
  });
});
