"use client";

import { useEffect, useState } from "react";
import { type Item, formatItemDate, itemCredit } from "@/content/items";
import {
  type DayCommunityStats,
  fetchDayStats,
} from "@/lib/community";
import { formatDayComparison } from "@/lib/community-stats";
import { formatCountdown, msUntilRollover } from "@/lib/daily";
import { buildShareText, copyText } from "@/lib/share";
import { CONFIDENCE_TIERS, type TileId, confidenceTier } from "@/lib/scoring";
import { type Stats, dayScore } from "@/lib/stats";
import type { StoredDay } from "@/lib/storage";

const TILE_STYLE: Record<TileId, { className: string; label: string }> = {
  exact: { className: "bg-good", label: "Dead on" },
  close: { className: "bg-mid", label: "Within two years" },
  near: { className: "bg-meh", label: "Within ten years" },
  miss: { className: "bg-bad", label: "Miss" },
};

function formatPoints(points: number): string {
  if (points > 0) return `+${points}`;
  if (points < 0) return `\u2212${Math.abs(points)}`;
  return "0";
}

function Countdown() {
  const [remaining, setRemaining] = useState(() => msUntilRollover());

  useEffect(() => {
    const timer = setInterval(() => setRemaining(msUntilRollover()), 1000);
    return () => clearInterval(timer);
  }, []);

  return <span className="tabular-nums">{formatCountdown(remaining)}</span>;
}

export function Summary({
  day,
  stats,
  items,
  initialCommunity,
}: {
  day: StoredDay;
  stats: Stats;
  items: readonly Item[];
  initialCommunity?: DayCommunityStats | null;
}) {
  const [copied, setCopied] = useState(false);
  const [community, setCommunity] = useState<DayCommunityStats | null>(
    initialCommunity ?? null,
  );
  const total = dayScore(day);

  useEffect(() => {
    if (initialCommunity) setCommunity(initialCommunity);
  }, [initialCommunity]);

  useEffect(() => {
    let cancelled = false;
    void fetchDayStats(day.dateKey, total).then((next) => {
      if (cancelled || !next) return;
      // Prefer the fresher sample so a GET that raced ahead of POST cannot wipe counts.
      setCommunity((prev) => {
        if (!prev) return next;
        return next.sampleSize >= prev.sampleSize ? next : prev;
      });
    });
    return () => {
      cancelled = true;
    };
  }, [day.dateKey, total]);

  const handleShare = async () => {
    const text = buildShareText(day, stats.streak);
    if (await copyText(text)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const dayLine = community
    ? formatDayComparison(
        community.beatCount,
        community.sampleSize,
        community.beatPct,
        community.rank,
      )
    : null;

  return (
    <div className="animate-rise">
      <p className="smallcaps text-center text-ink-faint">Puzzle #{day.number}</p>
      <p className="mt-2 text-center font-serif text-6xl leading-none tabular-nums text-ink">
        {total}
      </p>

      {dayLine && (
        <p className="mt-3 text-center text-sm text-ink-soft">{dayLine}</p>
      )}

      {/* Confidence against accuracy, which is the thing worth looking at. */}
      <ul className="mx-auto mt-8 flex max-w-xs flex-col gap-2.5">
        {day.rounds.map((round, index) => {
          const tier = confidenceTier(round.confidence);
          const tile = TILE_STYLE[round.tile];
          return (
            <li key={`${round.itemId}-${index}`} className="flex items-center gap-3 text-sm">
              <span aria-hidden="true" className="w-3 text-center text-accent">
                {tier.glyph}
              </span>
              <span className="w-24 shrink-0 text-ink-soft">{tier.label}</span>
              <span
                aria-hidden="true"
                className={`h-4 w-4 shrink-0 rounded-sm ${tile.className}`}
              />
              <span className="flex-1 text-ink-faint">{tile.label}</span>
              <span className="shrink-0 tabular-nums text-ink">
                {formatPoints(round.points)}
              </span>
            </li>
          );
        })}
      </ul>

      <button
        type="button"
        onClick={handleShare}
        className="mt-8 w-full border border-ink bg-ink px-4 py-3.5 font-serif text-lg text-paper transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        {copied ? "Copied" : "Share your result"}
      </button>
      <p aria-live="polite" className="sr-only">
        {copied ? "Result copied to clipboard" : ""}
      </p>

      <section className="mt-8 border-t border-rule pt-6">
        <h3 className="smallcaps text-ink-faint">Today&rsquo;s answers</h3>
        <ol className="mt-4 flex flex-col gap-5">
          {day.rounds.map((round, index) => {
            const item =
              items.find((candidate) => candidate.id === round.itemId) ?? items[index];
            if (!item) return null;
            const tile = TILE_STYLE[round.tile];
            return (
              <li key={`answer-${round.itemId}-${index}`}>
                <p className="font-serif text-[0.9375rem] leading-snug text-ink">{item.text}</p>
                <p className="mt-1.5 text-sm text-ink-soft">
                  You said {round.guess}
                  {" \u00b7 "}
                  <span className="text-ink">Actually {round.actual}</span>
                  {" \u00b7 "}
                  <span className="tabular-nums">{formatPoints(round.points)}</span>
                </p>
                <p className="mt-1 smallcaps text-ink-faint">
                  {formatItemDate(item)}
                  {" \u00b7 "}
                  {itemCredit(item)}
                  {" \u00b7 "}
                  {tile.label}
                </p>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">{item.context}</p>
              </li>
            );
          })}
        </ol>
      </section>

      <dl className="mt-8 grid grid-cols-3 gap-4 border-y border-rule py-5 text-center">
        <div>
          <dt className="smallcaps text-ink-faint">Streak</dt>
          <dd className="mt-1 font-serif text-2xl tabular-nums">{stats.streak}</dd>
        </div>
        <div>
          <dt className="smallcaps text-ink-faint">Played</dt>
          <dd className="mt-1 font-serif text-2xl tabular-nums">{stats.played}</dd>
        </div>
        <div>
          <dt className="smallcaps text-ink-faint">Best</dt>
          <dd className="mt-1 font-serif text-2xl tabular-nums">{stats.bestScore}</dd>
        </div>
      </dl>

      <section className="mt-7">
        <h3 className="smallcaps text-ink-faint">Your calibration</h3>
        <p className="mt-2 text-sm leading-relaxed text-ink-soft">
          {stats.played < 3
            ? "Play a few more days and this will tell you whether your confidence is worth trusting."
            : stats.overconfidence > 0.08
              ? "You claim more certainty than your results support. Try spending more hunches."
              : stats.overconfidence < -0.08
                ? "You are better than you give yourself credit for. Back your instincts harder."
                : "Your stated confidence tracks your accuracy closely. Well calibrated."}
        </p>

        <ul className="mt-4 flex flex-col gap-1.5 text-sm">
          {CONFIDENCE_TIERS.map((tier) => {
            const record = stats.byTier[tier.id];
            return (
              <li key={tier.id} className="flex items-baseline justify-between gap-4">
                <span className="text-ink-soft">{tier.label}</span>
                <span className="tabular-nums text-ink-faint">
                  {record.attempts === 0
                    ? "\u2014"
                    : `${record.hits} of ${record.attempts} landed`}
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      <p className="mt-9 text-center text-xs text-ink-faint">
        Next headlines in <Countdown />
      </p>
    </div>
  );
}
