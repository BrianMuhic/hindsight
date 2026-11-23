import { TILE_EMOJI, confidenceTier } from "./scoring";
import { dayScore } from "./stats";
import type { StoredDay } from "./storage";

/**
 * Plain text with emoji so it pastes anywhere, and no years anywhere in it so sharing can
 * never spoil the puzzle. Each row pairs the confidence glyph with the accuracy tile, which
 * is the comparison the whole game is about.
 */
export function buildShareText(day: StoredDay, streak: number): string {
  const grid = day.rounds
    .map((round) => `${confidenceTier(round.confidence).glyph}${TILE_EMOJI[round.tile]}`)
    .join("  ");

  const locked = day.rounds.filter((r) => r.confidence === "locked");
  const lockedHits = locked.filter((r) => r.tile !== "miss").length;

  const lines = [`Hindsight #${day.number} — ${dayScore(day)}`, "", grid];

  if (locked.length > 0) {
    lines.push(`Locked in ${lockedHits}/${locked.length}`);
  }
  if (streak > 1) {
    lines.push(`${streak} day streak`);
  }

  lines.push("", "hindsightplay.com");
  return lines.join("\n");
}

/** Falls back to a hidden textarea where the async clipboard API is unavailable. */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Permission denied or a non-secure context; try the legacy path.
  }

  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}
