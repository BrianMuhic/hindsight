import { describe, expect, it } from "vitest";
import {
  ITEMS,
  VERIFIED_COUNT,
  formatItemDate,
  itemDatePrecision,
  itemDecade,
  itemGroup,
  itemYear,
  type DatePrecision,
} from "@/content/items";
import { ROUNDS_PER_PUZZLE } from "./scoring";
import {
  DAYS_PER_CYCLE,
  MAX_YEAR,
  MIN_YEAR,
  buildPuzzle,
  isPinnedDate,
  daysBetween,
  localDateKey,
  puzzleNumberFor,
  shiftDateKey,
} from "./daily";

describe("content pool", () => {
  it("has unique ids", () => {
    const ids = new Set(ITEMS.map((i) => i.id));
    expect(ids.size).toBe(ITEMS.length);
  });

  it("keeps every answer inside the timeline the player can reach", () => {
    for (const item of ITEMS) {
      expect(itemYear(item)).toBeGreaterThanOrEqual(MIN_YEAR);
      expect(itemYear(item)).toBeLessThanOrEqual(MAX_YEAR);
    }
  });

  /** Every round needs a pre-guess deck and a post-guess line — no empty prompts. */
  it("gives every item a non-empty snippet and context", () => {
    for (const item of ITEMS) {
      expect(item.snippet.trim(), `${item.id}.snippet`).not.toBe("");
      expect(item.context.trim(), `${item.id}.context`).not.toBe("");
    }
  });

  /** A leaked year in the prompt makes the round unscoreable. Cheap to check, easy to miss. */
  it("never leaks a year in the displayed text or snippet", () => {
    for (const item of ITEMS) {
      for (const field of ["text", "snippet"] as const) {
        const years = item[field].match(/\b(1[89]\d{2}|20\d{2})\b/g);
        expect(years, `${item.id}.${field} contains ${years?.join(", ")}`).toBeNull();
      }
    }
  });

  /** Every claim that something was really printed has to be checkable. */
  it("cites a source for every verified item", () => {
    for (const item of ITEMS) {
      if (!item.verified) continue;
      expect(item.publication, item.id).toBeTruthy();
      expect(item.sourceUrl, item.id).toMatch(/^https:\/\//);
    }
  });

  it("has enough verified items for thirty days without repeats", () => {
    expect(ITEMS.length).toBeGreaterThanOrEqual(30 * ROUNDS_PER_PUZZLE);
  });

  /** Renderings are archived; the live pool is verified-only. */
  it("schedules only verified items", () => {
    expect(ITEMS.every((item) => item.verified)).toBe(true);
    expect(VERIFIED_COUNT).toBe(ITEMS.length);
  });

  /**
   * One publisher's anniversary retrospective was the easiest source to work from, which is
   * exactly why it dominated the verified pool. A ceiling makes that a build failure rather
   * than something a reviewer has to notice, and it only gets tightened.
   */
  it("does not let one publication dominate the verified pool", () => {
    const counts = new Map<string, number>();
    for (const item of ITEMS) {
      if (!item.verified) continue;
      counts.set(item.publication, (counts.get(item.publication) ?? 0) + 1);
    }

    const [publication, highest] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
    expect(highest / VERIFIED_COUNT, `${publication} dominates`).toBeLessThanOrEqual(0.5);
  });

  /**
   * Precision is read off the shape of this string, so a malformed date would silently
   * change how the reveal renders rather than failing loudly.
   */
  it("gives every item a well-formed date", () => {
    for (const item of ITEMS) {
      expect(item.date, item.id).toMatch(/^\d{4}(-\d{2}(-\d{2})?)?$/);
    }
  });

  it("shows only as much of a date as it has", () => {
    const samples: Record<DatePrecision, string> = { day: "", month: "", year: "" };
    for (const item of ITEMS) samples[itemDatePrecision(item)] ||= formatItemDate(item);

    if (samples.day) expect(samples.day).toMatch(/^[A-Z][a-z]+ \d{1,2}, \d{4}$/);
    if (samples.month) expect(samples.month).toMatch(/^[A-Z][a-z]+ \d{4}$/);
    if (samples.year) expect(samples.year).toMatch(/^\d{4}$/);
  });

  /** A pool clustered in one era makes the timeline predictable, which kills the bet. */
  it("spreads verified items over at least six decades", () => {
    const decades = new Set(ITEMS.filter((i) => i.verified).map(itemDecade));
    expect(decades.size).toBeGreaterThanOrEqual(6);
  });
});

describe("buildPuzzle", () => {
  it("is deterministic for a given date", () => {
    const a = buildPuzzle("2026-12-01");
    const b = buildPuzzle("2026-12-01");
    expect(a.rounds.map((r) => r.id)).toEqual(b.rounds.map((r) => r.id));
  });

  it("always fills every round with distinct items, preferring distinct decades and papers", () => {
    let fullDecadeDays = 0;
    let fullGroupDays = 0;
    const sample = 400;

    for (let day = 0; day < sample; day++) {
      const puzzle = buildPuzzle(shiftDateKey("2026-11-22", day));
      expect(puzzle.rounds).toHaveLength(ROUNDS_PER_PUZZLE);

      // Items never repeat — assembleCycle only relaxes decade/group, never uniqueness.
      const ids = new Set(puzzle.rounds.map((r) => r.id));
      expect(ids.size, `day ${day} repeated an item`).toBe(ROUNDS_PER_PUZZLE);

      const decades = new Set(puzzle.rounds.map(itemDecade));
      const groups = new Set(puzzle.rounds.map(itemGroup));
      if (decades.size === ROUNDS_PER_PUZZLE) fullDecadeDays += 1;
      if (groups.size === ROUNDS_PER_PUZZLE) fullGroupDays += 1;
    }

    // Ideal spread most days; late-cycle skew may force relaxation (see assembleCycle).
    expect(fullDecadeDays / sample).toBeGreaterThanOrEqual(0.6);
    expect(fullGroupDays / sample).toBeGreaterThanOrEqual(0.5);
  });

  it("orders rounds easiest first", () => {
    const rank = { easy: 0, medium: 1, hard: 2 };
    for (let day = 0; day < 60; day++) {
      const puzzle = buildPuzzle(shiftDateKey("2026-11-22", day));
      const ranks = puzzle.rounds.map((r) => rank[r.difficulty]);
      expect([...ranks].sort((a, b) => a - b)).toEqual(ranks);
    }
  });

  it("holds up before the epoch rather than producing a negative index", () => {
    const puzzle = buildPuzzle("2026-11-01");
    expect(puzzle.rounds).toHaveLength(ROUNDS_PER_PUZZLE);
    expect(new Set(puzzle.rounds.map((r) => r.id)).size).toBe(ROUNDS_PER_PUZZLE);
  });

  /** Each cycle consumes the pool once, so a cycle cannot contain a duplicate at all. */
  it("uses each item at most once per cycle", () => {
    for (let cycle = 0; cycle < 4; cycle++) {
      const ids: string[] = [];
      for (let day = 0; day < DAYS_PER_CYCLE; day++) {
        const key = shiftDateKey("2026-11-22", cycle * DAYS_PER_CYCLE + day);
        // Pinned days intentionally reuse another day's lineup; skip them here.
        if (isPinnedDate(key)) continue;
        ids.push(...buildPuzzle(key).rounds.map((r) => r.id));
      }
      expect(new Set(ids).size, `cycle ${cycle} repeated an item`).toBe(ids.length);
    }
  });

  /**
   * The player-facing property. Cycle boundaries can bring an item back sooner than a full
   * cycle, so this pins the gap that actually matters: the earlier window-based selection
   * served the same headline on consecutive days 13 times in 60.
   */
  it("leaves at least a fortnight between repeats", () => {
    const lastSeen = new Map<string, number>();
    let smallestGap = Infinity;

    for (let day = 0; day < DAYS_PER_CYCLE * 4; day++) {
      const key = shiftDateKey("2026-11-22", day);
      if (isPinnedDate(key)) continue;
      for (const round of buildPuzzle(key).rounds) {
        const previous = lastSeen.get(round.id);
        if (previous !== undefined) smallestGap = Math.min(smallestGap, day - previous);
        lastSeen.set(round.id, day);
      }
    }

    expect(smallestGap).toBeGreaterThanOrEqual(14);
  });

  it("uses every item at least once across a few cycles", () => {
    const used = new Set<string>();
    for (let day = 0; day < DAYS_PER_CYCLE * 4; day++) {
      for (const round of buildPuzzle(shiftDateKey("2026-11-22", day)).rounds) {
        used.add(round.id);
      }
    }
    expect(used.size).toBe(ITEMS.length);
  });
});

describe("date helpers", () => {
  it("numbers the epoch as puzzle 1", () => {
    expect(puzzleNumberFor("2026-11-22")).toBe(1);
    expect(puzzleNumberFor("2026-11-23")).toBe(2);
  });

  it("serves the pinned day-1 lineup on 2026-11-23", () => {
    expect(buildPuzzle("2026-11-23").rounds.map((r) => r.id)).toEqual([
      "three-mile-island-news",
      "apple-macintosh",
      "thatcher-resigns",
      "usain-bolt-beijing",
      "snapchat-spectacles",
    ]);
  });

  it("counts days across a DST boundary and a leap day", () => {
    expect(daysBetween("2027-03-01", "2027-03-31")).toBe(30);
    expect(daysBetween("2028-02-28", "2028-03-01")).toBe(2);
  });

  it("round-trips shiftDateKey", () => {
    expect(shiftDateKey("2026-12-31", 1)).toBe("2027-01-01");
    expect(shiftDateKey("2027-01-01", -1)).toBe("2026-12-31");
  });

  it("reads the local calendar date, not the UTC one", () => {
    expect(localDateKey(new Date(2026, 10, 22, 23, 30))).toBe("2026-11-22");
    expect(localDateKey(new Date(2026, 0, 1, 0, 15))).toBe("2026-01-01");
  });
});
