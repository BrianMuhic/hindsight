import { describe, expect, it } from "vitest";
import {
  ACCURACY_BANDS,
  CONFIDENCE_TIERS,
  MAX_BASE,
  breakEvenProbability,
  expectedValue,
  scoreRound,
} from "./scoring";

describe("scoreRound", () => {
  it("pays the base times the multiplier on a hit", () => {
    expect(scoreRound(1969, 1969, "locked").points).toBe(300);
    expect(scoreRound(1969, 1969, "hunch").points).toBe(100);
    expect(scoreRound(1970, 1969, "sure").points).toBe(160);
  });

  it("charges only the penalty on a miss, regardless of how far off", () => {
    expect(scoreRound(1900, 1969, "locked").points).toBe(-60);
    expect(scoreRound(1955, 1969, "locked").points).toBe(-60);
    expect(scoreRound(1900, 1969, "hunch").points).toBe(0);
  });

  it("treats the band boundaries as inclusive", () => {
    expect(scoreRound(1974, 1969, "hunch").base).toBe(35);
    expect(scoreRound(1975, 1969, "hunch").base).toBe(15);
    expect(scoreRound(1979, 1969, "hunch").base).toBe(15);
    expect(scoreRound(1980, 1969, "hunch").base).toBe(0);
  });

  /**
   * Playtesting the first curve, being a few years off felt like failing rather than nearly
   * getting it. These pin the shape that fixed it, because the numbers are tempting to
   * tighten one band at a time and the cliff is only obvious once you play it.
   */
  it("decays gradually rather than falling off a cliff", () => {
    for (let i = 1; i < ACCURACY_BANDS.length; i++) {
      const drop = ACCURACY_BANDS[i - 1].base - ACCURACY_BANDS[i].base;
      expect(drop, `drop into "${ACCURACY_BANDS[i].label}"`).toBeGreaterThan(0);
      expect(drop, `drop into "${ACCURACY_BANDS[i].label}"`).toBeLessThanOrEqual(20);
    }
  });

  it("still pays well for a guess that is close but not exact", () => {
    // A three-year error on a 126-year timeline deserves better than a consolation prize.
    expect(scoreRound(1972, 1969, "hunch").base).toBeGreaterThanOrEqual(MAX_BASE * 0.4);
    // And landing within a decade has to read as scoring, not as a near-miss of a miss.
    expect(scoreRound(1979, 1969, "hunch").base).toBeGreaterThanOrEqual(MAX_BASE * 0.1);
  });

  it("is symmetric about the true year", () => {
    for (let offset = 0; offset <= 20; offset++) {
      expect(scoreRound(1969 + offset, 1969, "sure").points).toBe(
        scoreRound(1969 - offset, 1969, "sure").points,
      );
    }
  });
});

describe("confidence incentives", () => {
  /**
   * The load-bearing property of the whole game. If these thresholds collapse onto each
   * other, some tier is never the uniquely correct pick and the bet stops being a decision.
   */
  it("gives every tier its own range of optimal belief", () => {
    for (let i = 1; i < CONFIDENCE_TIERS.length - 1; i++) {
      const lower = breakEvenProbability(CONFIDENCE_TIERS[i - 1], CONFIDENCE_TIERS[i]);
      const upper = breakEvenProbability(CONFIDENCE_TIERS[i], CONFIDENCE_TIERS[i + 1]);
      expect(upper).toBeGreaterThan(lower);
    }
  });

  it("holds that separation across every plausible payout", () => {
    for (let base = 10; base <= MAX_BASE; base += 5) {
      for (let i = 1; i < CONFIDENCE_TIERS.length - 1; i++) {
        const lower = breakEvenProbability(CONFIDENCE_TIERS[i - 1], CONFIDENCE_TIERS[i], base);
        const upper = breakEvenProbability(CONFIDENCE_TIERS[i], CONFIDENCE_TIERS[i + 1], base);
        expect(upper).toBeGreaterThan(lower);
      }
    }
  });

  it("makes each tier the single best expected value somewhere", () => {
    const bestTierAt = (p: number) =>
      CONFIDENCE_TIERS.reduce((best, tier) =>
        expectedValue(tier, p) > expectedValue(best, p) ? tier : best,
      ).id;

    expect(bestTierAt(0.1)).toBe("hunch");
    expect(bestTierAt(0.32)).toBe("sure");
    expect(bestTierAt(0.8)).toBe("locked");
  });

  it("never rewards overstating confidence on a coin flip of a guess", () => {
    expect(expectedValue(CONFIDENCE_TIERS[2], 0.1)).toBeLessThan(
      expectedValue(CONFIDENCE_TIERS[0], 0.1),
    );
  });
});
