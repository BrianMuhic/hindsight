"use client";

import { CONFIDENCE_TIERS, type ConfidenceId } from "@/lib/scoring";

/**
 * The payouts are on the buttons on purpose. The bet is only a real decision if the player
 * can see what each tier costs before committing.
 */
export function ConfidencePicker({
  guess,
  onPick,
}: {
  guess: number;
  onPick: (id: ConfidenceId) => void;
}) {
  return (
    <div className="animate-rise">
      <p className="mb-4 text-center text-sm text-ink-soft">
        You said <span className="font-serif text-base text-ink tabular-nums">{guess}</span>.
        How sure are you?
      </p>

      <div className="flex flex-col gap-2">
        {CONFIDENCE_TIERS.map((tier) => (
          <button
            key={tier.id}
            type="button"
            onClick={() => onPick(tier.id)}
            className="group flex items-center gap-4 border border-ink/15 bg-paper px-4 py-3.5 text-left transition-colors hover:border-ink/50 hover:bg-paper-sunk/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <span aria-hidden="true" className="text-lg leading-none text-accent">
              {tier.glyph}
            </span>

            <span className="min-w-0 flex-1">
              <span className="block font-serif text-lg leading-tight text-ink">
                {tier.label}
              </span>
              <span className="block text-xs text-ink-faint">{tier.blurb}</span>
            </span>

            <span className="shrink-0 text-right tabular-nums">
              <span className="block text-sm text-ink">&times;{tier.multiplier}</span>
              <span className="block text-xs text-ink-faint">
                {tier.penalty > 0 ? `\u2212${tier.penalty} if wrong` : "no penalty"}
              </span>
            </span>
          </button>
        ))}
      </div>

      <p className="mt-4 text-center text-xs leading-relaxed text-ink-faint">
        A miss is more than ten years out.
      </p>
    </div>
  );
}
