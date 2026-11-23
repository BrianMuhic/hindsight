import { getCloudflareContext } from "@opennextjs/cloudflare";
import { parseDateKeyParam } from "@/lib/community-api";
import { readDayComparison } from "@/lib/community-store";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const dateKey = parseDateKeyParam(url.searchParams.get("dateKey"));
  if (!dateKey) {
    return Response.json({ error: "Invalid dateKey" }, { status: 400 });
  }

  const dayScoreRaw = url.searchParams.get("dayScore");
  const dayScore = dayScoreRaw === null ? NaN : Number(dayScoreRaw);
  if (!Number.isFinite(dayScore)) {
    return Response.json({ error: "Invalid dayScore" }, { status: 400 });
  }

  const { env } = await getCloudflareContext({ async: true });
  const kv = env.HINDSIGHT_STATS;
  if (!kv) {
    return Response.json({ error: "Stats unavailable" }, { status: 503 });
  }

  const day = await readDayComparison(kv, dateKey, dayScore);

  return Response.json(
    { ok: true, day },
    {
      headers: {
        "Cache-Control": "public, max-age=60",
      },
    },
  );
}
