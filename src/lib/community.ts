import { getAnonId } from "./anon";
import type { ConfidenceId } from "./scoring";

export interface RoundCommunityStats {
  beatPct: number | null;
  withinTwoYearsPct: number | null;
  sampleSize: number;
}

export interface DayCommunityStats {
  beatCount: number;
  sampleSize: number;
  beatPct: number | null;
  rank: number;
}

export interface ScoreResponse {
  ok: true;
  sampleSize: number;
  round: RoundCommunityStats;
  day?: DayCommunityStats;
}

export interface SubmitRoundInput {
  dateKey: string;
  roundIndex: number;
  guess: number;
  confidence: ConfidenceId;
  points: number;
  dayScore?: number;
}

/** Posts a round for community stats. Never throws — play must not depend on this. */
export async function submitRound(
  input: SubmitRoundInput,
): Promise<ScoreResponse | null> {
  try {
    const res = await fetch("/api/score", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...input, anonId: getAnonId() }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as ScoreResponse;
    return data?.ok ? data : null;
  } catch {
    return null;
  }
}

/** Quiet refresh for Summary revisit. */
export async function fetchDayStats(
  dateKey: string,
  dayScore: number,
): Promise<DayCommunityStats | null> {
  try {
    const params = new URLSearchParams({
      dateKey,
      dayScore: String(dayScore),
    });
    const res = await fetch(`/api/stats?${params}`);
    if (!res.ok) return null;
    const data = (await res.json()) as { ok?: boolean; day?: DayCommunityStats };
    return data?.ok && data.day ? data.day : null;
  } catch {
    return null;
  }
}
