"use client";

import { CONFIDENCE_TIERS, ROUNDS_PER_PUZZLE } from "@/lib/scoring";

export function Intro({
  puzzleNumber,
  streak,
  onStart,
}: {
  puzzleNumber: number;
  streak: number;
  onStart: () => void;
}) {
  return (
    <div className="animate-rise text-center">
      <p className="mx-auto max-w-sm text-balance text-[0.9375rem] leading-relaxed text-ink-soft">
        {ROUNDS_PER_PUZZLE} real headlines with their dates hidden. Guess the year, then bet
        on how sure you are.
      </p>

      <dl className="mx-auto mt-7 flex max-w-xs flex-col gap-2 text-left text-sm">
        {CONFIDENCE_TIERS.map((tier) => (
          <div key={tier.id} className="flex items-baseline gap-3">
            <dt className="flex items-baseline gap-2 text-ink-soft">
              <span aria-hidden="true" className="text-accent">
                {tier.glyph}
              </span>
              {tier.label}
            </dt>
            <dd className="flex-1 border-b border-dotted border-rule" />
            <dd className="shrink-0 tabular-nums text-ink-faint">
              &times;{tier.multiplier}
              {tier.penalty > 0 && `, \u2212${tier.penalty} if wrong`}
            </dd>
          </div>
        ))}
      </dl>

      <p className="mt-6 text-xs leading-relaxed text-ink-faint">
        Bold and right scores big. Confident and wrong costs you.
      </p>

      <button
        type="button"
        onClick={onStart}
        className="mt-8 w-full border border-ink bg-ink px-4 py-3.5 font-serif text-lg text-paper transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        Play puzzle #{puzzleNumber}
      </button>

      {streak > 0 && (
        <p className="mt-4 text-xs text-ink-faint">{streak} day streak going</p>
      )}
    </div>
  );
}
