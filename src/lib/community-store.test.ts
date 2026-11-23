import { describe, expect, it } from "vitest";
import { recordDayScore, recordRoundGuess } from "./community-store";

class MemoryKV {
  private store = new Map<string, string>();

  async get(key: string, type?: "json"): Promise<string | object | null> {
    const raw = this.store.get(key) ?? null;
    if (raw === null) return null;
    if (type === "json") return JSON.parse(raw) as object;
    return raw;
  }

  async put(key: string, value: string): Promise<void> {
    this.store.set(key, value);
  }
}

describe("community-store dedup", () => {
  it("does not double-count the same anon round", async () => {
    const kv = new MemoryKV() as unknown as KVNamespace;
    const opts = {
      dateKey: "2026-11-22",
      anonId: "player-one-uuid",
      roundIndex: 0,
      guess: 1969,
      actual: 1969,
    };

    await recordRoundGuess(kv, opts);
    await recordRoundGuess(kv, opts);

    for (let i = 0; i < 4; i++) {
      await recordRoundGuess(kv, {
        ...opts,
        anonId: `other-${i}`,
        guess: 1980,
      });
    }

    const again = await recordRoundGuess(kv, opts);
    expect(again.sampleSize).toBe(5);
  });

  it("records a day score once per anon", async () => {
    const kv = new MemoryKV() as unknown as KVNamespace;
    const base = { dateKey: "2026-11-22", anonId: "player-one-uuid", dayScore: 500 };

    await recordDayScore(kv, base);
    for (let i = 0; i < 4; i++) {
      await recordDayScore(kv, {
        dateKey: base.dateKey,
        anonId: `other-${i}`,
        dayScore: 100,
      });
    }

    const second = await recordDayScore(kv, base);
    expect(second.sampleSize).toBe(5);
    expect(second.beatCount).toBe(4);
    expect(second.rank).toBe(1);
  });
});
