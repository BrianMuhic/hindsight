"use client";

import { type Item, formatItemDate, itemCredit } from "@/content/items";
import { formatRoundComparison } from "@/lib/community-stats";
import type { RoundCommunityStats } from "@/lib/community";
import { type RoundScore, bandNamesError, confidenceTier } from "@/lib/scoring";
import type { StoredRound } from "@/lib/storage";
import { useCountUp } from "@/lib/use-count-up";

function formatPoints(points: number): string {
  if (points > 0) return `+${points}`;
  if (points < 0) return `\u2212${Math.abs(points)}`;
  return "0";
}

export function RoundReveal({
  item,
  round,
  score,
  isLastRound,
  community,
  onContinue,
}: {
  item: Item;
  round: StoredRound;
  score: RoundScore;
  isLastRound: boolean;
  community: RoundCommunityStats | null;
  onContinue: () => void;
}) {
  const animatedPoints = useCountUp(score.points);
  const tier = confidenceTier(round.confidence);

  // Single-year bands name the error themselves; the loose ones need it spelled out.
  const verdict = bandNamesError(score.band)
    ? score.band.label
    : `${score.band.label} \u2014 ${score.error} years out`;

  const communityLine =
    community &&
    formatRoundComparison(community.beatPct, community.withinTwoYearsPct);

  return (
    <div className="animate-rise">
      {/* Which needle is which. Also the accessible version of the colour coding. */}
      <div className="flex items-center justify-center gap-6 text-xs text-ink-soft">
        <span className="flex items-center gap-2">
          <span aria-hidden="true" className="h-3.5 w-0.5 bg-ink-faint" />
          You said {round.guess}
        </span>
        <span className="flex items-center gap-2 text-ink">
          <span aria-hidden="true" className="h-3.5 w-0.5 bg-ink" />
          Actually {round.actual}
        </span>
      </div>

      <div className="mt-6 flex items-baseline justify-center gap-3">
        <span
          className={`font-serif text-5xl leading-none tabular-nums ${
            score.points > 0 ? "text-ink" : "text-bad"
          }`}
        >
          {formatPoints(animatedPoints)}
        </span>
      </div>

      <p className="mt-2 text-center text-sm text-ink-soft">
        {verdict}
        {score.points > 0 && (
          <>
            {" \u00b7 "}
            {score.base} &times; {score.multiplier} for {tier.label.toLowerCase()}
          </>
        )}
        {score.isMiss && score.penalty > 0 && (
          <>
            {" \u00b7 "}
            {tier.label} cost you {score.penalty}
          </>
        )}
      </p>

      {communityLine && (
        <p className="mt-3 text-center text-sm text-ink-soft">{communityLine}</p>
      )}

      <div className="mt-7 border-t border-rule pt-5">
        <p className="smallcaps text-ink-faint">{formatItemDate(item)}</p>
        <p className="mt-1.5 font-serif text-base text-ink">{itemCredit(item)}</p>
        <p className="mt-2.5 text-[0.9375rem] leading-relaxed text-ink-soft">{item.context}</p>
      </div>

      <button
        type="button"
        onClick={onContinue}
        autoFocus
        className="mt-7 w-full border border-ink bg-ink px-4 py-3.5 font-serif text-lg text-paper transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        {isLastRound ? "See your day" : "Next headline"}
      </button>
    </div>
  );
}
