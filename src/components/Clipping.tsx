import { type Item, itemByline } from "@/content/items";

/**
 * The hero of the screen. Headlines are set like newsprint; posts get a quieter quote
 * treatment so the two kinds never feel like the same card with different text. A short
 * deck (`snippet`) sits under either, giving the player a little more to reason from.
 */
export function Clipping({ item, round, total }: { item: Item; round: number; total: number }) {
  return (
    <figure className="animate-rise border-y-2 border-ink/80 bg-paper/40 px-1 py-6 sm:py-8">
      <figcaption className="mb-4 flex items-baseline justify-between gap-4 text-ink-faint">
        <span className="smallcaps truncate">{itemByline(item) ?? "\u00a0"}</span>
        <span className="smallcaps shrink-0 tabular-nums">
          {round} / {total}
        </span>
      </figcaption>

      {item.kind === "headline" ? (
        <h2 className="text-balance font-serif text-2xl leading-[1.15] text-ink sm:text-[2rem]">
          {item.text}
        </h2>
      ) : (
        <blockquote className="text-balance font-serif text-2xl leading-snug text-ink sm:text-[2rem]">
          <span aria-hidden="true" className="text-ink-faint">
            &ldquo;
          </span>
          {item.text}
          <span aria-hidden="true" className="text-ink-faint">
            &rdquo;
          </span>
        </blockquote>
      )}

      <p className="mt-3.5 max-w-prose text-pretty font-serif text-[0.9375rem] leading-snug text-ink-soft sm:text-base">
        {item.snippet}
      </p>
    </figure>
  );
}
