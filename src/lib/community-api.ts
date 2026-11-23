import { MAX_YEAR, MIN_YEAR } from "./daily";
import { ROUNDS_PER_PUZZLE, type ConfidenceId, CONFIDENCE_TIERS } from "./scoring";

const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;
const CONFIDENCE_IDS = new Set(CONFIDENCE_TIERS.map((t) => t.id));

export interface ScoreRequestBody {
  dateKey: string;
  roundIndex: number;
  guess: number;
  confidence: ConfidenceId;
  points: number;
  dayScore?: number;
  anonId: string;
}

export type ScoreRequestError = { error: string };

export function parseScoreRequest(
  body: unknown,
): ScoreRequestBody | ScoreRequestError {
  if (!body || typeof body !== "object") {
    return { error: "Invalid JSON body" };
  }

  const raw = body as Record<string, unknown>;
  const dateKey = raw.dateKey;
  const roundIndex = raw.roundIndex;
  const guess = raw.guess;
  const confidence = raw.confidence;
  const points = raw.points;
  const anonId = raw.anonId;
  const dayScore = raw.dayScore;

  if (typeof dateKey !== "string" || !DATE_KEY_RE.test(dateKey)) {
    return { error: "Invalid dateKey" };
  }
  if (
    typeof roundIndex !== "number" ||
    !Number.isInteger(roundIndex) ||
    roundIndex < 0 ||
    roundIndex >= ROUNDS_PER_PUZZLE
  ) {
    return { error: "Invalid roundIndex" };
  }
  if (
    typeof guess !== "number" ||
    !Number.isInteger(guess) ||
    guess < MIN_YEAR ||
    guess > MAX_YEAR
  ) {
    return { error: "Invalid guess" };
  }
  if (typeof confidence !== "string" || !CONFIDENCE_IDS.has(confidence as ConfidenceId)) {
    return { error: "Invalid confidence" };
  }
  if (typeof points !== "number" || !Number.isFinite(points)) {
    return { error: "Invalid points" };
  }
  if (typeof anonId !== "string" || anonId.length < 8 || anonId.length > 80) {
    return { error: "Invalid anonId" };
  }
  if (
    dayScore !== undefined &&
    (typeof dayScore !== "number" || !Number.isFinite(dayScore))
  ) {
    return { error: "Invalid dayScore" };
  }

  return {
    dateKey,
    roundIndex,
    guess,
    confidence: confidence as ConfidenceId,
    points,
    anonId,
    ...(typeof dayScore === "number" ? { dayScore } : {}),
  };
}

export function parseDateKeyParam(value: string | null): string | null {
  if (!value || !DATE_KEY_RE.test(value)) return null;
  return value;
}
