import { describe, expect, it } from "vitest";
import { buildShareText } from "./share";
import type { StoredDay } from "./storage";

const day: StoredDay = {
  dateKey: "2026-11-22",
  number: 1,
  complete: true,
  rounds: [
    { itemId: "a", guess: 1962, actual: 1957, confidence: "locked", error: 5, points: 60, tile: "near" },
    { itemId: "b", guess: 1963, actual: 1990, confidence: "locked", error: 27, points: -60, tile: "miss" },
    { itemId: "c", guess: 2011, actual: 2011, confidence: "sure", error: 0, points: 200, tile: "exact" },
  ],
};

describe("buildShareText", () => {
  it("pairs each confidence glyph with its accuracy tile", () => {
    expect(buildShareText(day, 1)).toBe(
      [
        "Hindsight #1 — 200",
        "",
        "●⬜  ●🟥  ◐🟩",
        "Locked in 1/2",
        "",
        "hindsightplay.com",
      ].join("\n"),
    );
  });

  it("ends with the public domain so shares drive traffic", () => {
    expect(buildShareText(day, 1)).toMatch(/\nhindsightplay\.com$/);
  });

  /** A shared result that leaks a year would spoil the puzzle for whoever reads it. */
  it("never contains a four-digit year", () => {
    expect(buildShareText(day, 6)).not.toMatch(/\b(1[89]\d{2}|20\d{2})\b/);
  });

  it("mentions a streak only once it is worth mentioning", () => {
    expect(buildShareText(day, 1)).not.toContain("streak");
    expect(buildShareText(day, 6)).toContain("6 day streak");
  });

  it("omits the locked line when nothing was locked in", () => {
    const cautious: StoredDay = {
      ...day,
      rounds: day.rounds.map((round) => ({ ...round, confidence: "hunch" as const })),
    };
    expect(buildShareText(cautious, 1)).not.toContain("Locked in");
  });
});
