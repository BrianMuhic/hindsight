import { getCloudflareContext } from "@opennextjs/cloudflare";
import { itemYear } from "@/content/items";
import { parseScoreRequest } from "@/lib/community-api";
import { recordDayScore, recordRoundGuess } from "@/lib/community-store";
import { buildPuzzle } from "@/lib/daily";
import { ROUNDS_PER_PUZZLE } from "@/lib/scoring";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = parseScoreRequest(body);
  if ("error" in parsed) {
    return Response.json({ error: parsed.error }, { status: 400 });
  }

  const puzzle = buildPuzzle(parsed.dateKey);
  const item = puzzle.rounds[parsed.roundIndex];
  if (!item) {
    return Response.json({ error: "Unknown round" }, { status: 400 });
  }

  const { env } = await getCloudflareContext({ async: true });
  const kv = env.HINDSIGHT_STATS;
  if (!kv) {
    return Response.json({ error: "Stats unavailable" }, { status: 503 });
  }

  const actual = itemYear(item);
  const round = await recordRoundGuess(kv, {
    dateKey: parsed.dateKey,
    anonId: parsed.anonId,
    roundIndex: parsed.roundIndex,
    guess: parsed.guess,
    actual,
  });

  const isFinalRound = parsed.roundIndex === ROUNDS_PER_PUZZLE - 1;
  const day =
    isFinalRound && typeof parsed.dayScore === "number"
      ? await recordDayScore(kv, {
          dateKey: parsed.dateKey,
          anonId: parsed.anonId,
          dayScore: parsed.dayScore,
        })
      : undefined;

  return Response.json({
    ok: true,
    sampleSize: round.sampleSize,
    round: {
      beatPct: round.beatPct,
      withinTwoYearsPct: round.withinTwoYearsPct,
      sampleSize: round.sampleSize,
    },
    ...(day ? { day } : {}),
  });
}
