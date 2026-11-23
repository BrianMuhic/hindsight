import {
  type Histogram,
  dayBeatStats,
  emptyHistogram,
  incrementHistogram,
  roundBeatPct,
  withinTwoYearsPct,
} from "./community-stats";

export interface DayMeta {
  plays: number;
  updatedAt: string;
}

export interface RoundComparison {
  beatPct: number | null;
  withinTwoYearsPct: number | null;
  sampleSize: number;
}

export interface DayComparison {
  beatCount: number;
  sampleSize: number;
  beatPct: number | null;
  rank: number;
}

function playKey(dateKey: string, anonId: string, roundIndex: number): string {
  return `play:${dateKey}:${anonId}:${roundIndex}`;
}

function dayPlayKey(dateKey: string, anonId: string): string {
  return `dayplay:${dateKey}:${anonId}`;
}

function guessKey(dateKey: string, roundIndex: number): string {
  return `guess:${dateKey}:${roundIndex}`;
}

function scoreKey(dateKey: string): string {
  return `score:${dateKey}`;
}

function metaKey(dateKey: string): string {
  return `meta:${dateKey}`;
}

async function readHistogram(kv: KVNamespace, key: string): Promise<Histogram> {
  const raw = await kv.get(key, "json");
  if (!raw || typeof raw !== "object") return emptyHistogram();
  return raw as Histogram;
}

async function readMeta(kv: KVNamespace, dateKey: string): Promise<DayMeta> {
  const raw = await kv.get(metaKey(dateKey), "json");
  if (!raw || typeof raw !== "object") {
    return { plays: 0, updatedAt: new Date(0).toISOString() };
  }
  const meta = raw as DayMeta;
  return {
    plays: typeof meta.plays === "number" ? meta.plays : 0,
    updatedAt: typeof meta.updatedAt === "string" ? meta.updatedAt : new Date(0).toISOString(),
  };
}

export async function recordRoundGuess(
  kv: KVNamespace,
  opts: {
    dateKey: string;
    anonId: string;
    roundIndex: number;
    guess: number;
    actual: number;
  },
): Promise<RoundComparison> {
  const { dateKey, anonId, roundIndex, guess, actual } = opts;
  const dedupe = playKey(dateKey, anonId, roundIndex);
  const alreadyCounted = (await kv.get(dedupe)) !== null;
  const key = guessKey(dateKey, roundIndex);
  let histogram = await readHistogram(kv, key);

  if (!alreadyCounted) {
    histogram = incrementHistogram(histogram, guess);
    await Promise.all([
      kv.put(key, JSON.stringify(histogram)),
      kv.put(dedupe, "1"),
    ]);
  }

  return {
    beatPct: roundBeatPct(histogram, guess, actual),
    withinTwoYearsPct: withinTwoYearsPct(histogram, actual),
    sampleSize: Object.values(histogram).reduce((a, b) => a + b, 0),
  };
}

export async function recordDayScore(
  kv: KVNamespace,
  opts: {
    dateKey: string;
    anonId: string;
    dayScore: number;
  },
): Promise<DayComparison> {
  const { dateKey, anonId, dayScore: score } = opts;
  const dedupe = dayPlayKey(dateKey, anonId);
  const alreadyCounted = (await kv.get(dedupe)) !== null;
  const key = scoreKey(dateKey);
  let histogram = await readHistogram(kv, key);

  if (!alreadyCounted) {
    histogram = incrementHistogram(histogram, score);
    const meta = await readMeta(kv, dateKey);
    const nextMeta: DayMeta = {
      plays: meta.plays + 1,
      updatedAt: new Date().toISOString(),
    };
    await Promise.all([
      kv.put(key, JSON.stringify(histogram)),
      kv.put(dedupe, "1"),
      kv.put(metaKey(dateKey), JSON.stringify(nextMeta)),
    ]);
  }

  return dayBeatStats(histogram, score);
}

export async function readDayComparison(
  kv: KVNamespace,
  dateKey: string,
  dayScore: number,
): Promise<DayComparison> {
  const histogram = await readHistogram(kv, scoreKey(dateKey));
  return dayBeatStats(histogram, dayScore);
}

export async function readRoundComparison(
  kv: KVNamespace,
  opts: { dateKey: string; roundIndex: number; guess: number; actual: number },
): Promise<RoundComparison> {
  const histogram = await readHistogram(kv, guessKey(opts.dateKey, opts.roundIndex));
  return {
    beatPct: roundBeatPct(histogram, opts.guess, opts.actual),
    withinTwoYearsPct: withinTwoYearsPct(histogram, opts.actual),
    sampleSize: Object.values(histogram).reduce((a, b) => a + b, 0),
  };
}
