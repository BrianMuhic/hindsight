/**
 * Content pipeline health: pool size, unique runway, candidate backlog, near-dupes.
 *
 * Usage:
 *   npm run content:status
 */

import { ITEMS } from "../src/content/items";
import {
  DAYS_PER_CYCLE,
  EPOCH_DATE_KEY,
  daysBetween,
  localDateKey,
  shiftDateKey,
} from "../src/lib/daily";
import { ROUNDS_PER_PUZZLE } from "../src/lib/scoring";
import { loadAllCandidates } from "./lib/candidates.mjs";

function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function wordSet(text: string): Set<string> {
  return new Set(normalizeText(text).split(" ").filter((w) => w.length > 2));
}

function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 && b.size === 0) return 1;
  let inter = 0;
  for (const w of a) if (b.has(w)) inter += 1;
  const union = a.size + b.size - inter;
  return union === 0 ? 0 : inter / union;
}

function findNearDuplicates(
  items: { id: string; text: string }[],
  threshold = 0.72,
): { a: string; b: string; score: number; exact: boolean }[] {
  const pairs: { a: string; b: string; score: number; exact: boolean }[] = [];
  const normalized = items.map((item) => ({
    id: item.id,
    raw: item.text,
    norm: normalizeText(item.text),
    words: wordSet(item.text),
  }));

  for (let i = 0; i < normalized.length; i++) {
    for (let j = i + 1; j < normalized.length; j++) {
      const left = normalized[i];
      const right = normalized[j];
      const exact = left.norm === right.norm && left.norm.length > 0;
      const score = exact ? 1 : jaccard(left.words, right.words);
      if (exact || score >= threshold) {
        pairs.push({ a: left.id, b: right.id, score, exact });
      }
    }
  }

  return pairs.sort((x, y) => y.score - x.score || x.a.localeCompare(y.a));
}

function countBy(values: string[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const value of values) out[value] = (out[value] ?? 0) + 1;
  return out;
}

function formatCounts(counts: Record<string, number>): string {
  const entries = Object.entries(counts).sort(
    (a, b) => b[1] - a[1] || a[0].localeCompare(b[0]),
  );
  if (entries.length === 0) return "(none)";
  return entries.map(([k, n]) => `${k}: ${n}`).join(", ");
}

async function main() {
  const today = localDateKey();
  const leftover = ITEMS.length % ROUNDS_PER_PUZZLE;
  const lastUniqueDay = shiftDateKey(EPOCH_DATE_KEY, DAYS_PER_CYCLE - 1);
  const firstReuseDay = shiftDateKey(EPOCH_DATE_KEY, DAYS_PER_CYCLE);
  const daysUntilReuse = daysBetween(today, firstReuseDay);

  const candidates = await loadAllCandidates();
  const open = candidates.filter(
    (c) => c.status !== "promoted" && c.status !== "rejected",
  );
  const byStatus = countBy(candidates.map((c) => c.status || "candidate"));
  const openGenres = open.flatMap((c) =>
    Array.isArray(c.genre) && c.genre.length > 0 ? c.genre : ["(untagged)"],
  );
  const byGenre = countBy(openGenres);
  const needsTranscription = open.filter((c) => c.needsTranscription).length;
  const readyToPromote = open.filter(
    (c) =>
      !c.needsTranscription &&
      (c.proposedText || "").trim() &&
      (c.snippet || "").trim() &&
      (c.context || "").trim() &&
      c.difficulty,
  ).length;

  const nearDupes = findNearDuplicates(
    ITEMS.map((item) => ({ id: item.id, text: item.text })),
  );

  console.log("Hindsight content status");
  console.log("========================");
  console.log(`Today:              ${today}`);
  console.log(`Epoch (puzzle #1):  ${EPOCH_DATE_KEY}`);
  console.log("");
  console.log("Pool");
  console.log(`  Verified items:   ${ITEMS.length}`);
  console.log(`  Rounds / day:     ${ROUNDS_PER_PUZZLE}`);
  console.log(`  Unique days:      ${DAYS_PER_CYCLE}  (before any headline repeats)`);
  console.log(`  Leftover sit-outs:${leftover}`);
  console.log("");
  console.log("Runway");
  console.log(`  Last unique day:  ${lastUniqueDay}`);
  console.log(`  First reuse day:  ${firstReuseDay}  ← content uniqueness runs out here`);
  if (daysUntilReuse > 0) {
    console.log(`  Days until reuse: ${daysUntilReuse} (from today)`);
  } else if (daysUntilReuse === 0) {
    console.log("  Days until reuse: 0 (reuse starts today)");
  } else {
    console.log(
      `  Days until reuse: already ${Math.abs(daysUntilReuse)} day(s) into reuse territory`,
    );
  }
  console.log(
    `  Tip: add ${ROUNDS_PER_PUZZLE - leftover || ROUNDS_PER_PUZZLE} more verified item(s) to gain another unique day.`,
  );
  console.log("");
  console.log("Candidate backlog");
  console.log(`  Total records:    ${candidates.length}`);
  console.log(`  By status:        ${formatCounts(byStatus)}`);
  console.log(`  Open (reviewable):${open.length}`);
  console.log(`  Open by genre:    ${formatCounts(byGenre)}`);
  console.log(`  Need transcription:${needsTranscription}`);
  console.log(`  Ready to promote: ${readyToPromote}`);
  console.log("");
  console.log("Near-duplicate headlines in live pool");
  if (nearDupes.length === 0) {
    console.log("  (none above threshold)");
  } else {
    const shown = nearDupes.slice(0, 25);
    for (const pair of shown) {
      const label = pair.exact ? "exact" : `~${pair.score.toFixed(2)}`;
      console.log(`  ${label}  ${pair.a}  ↔  ${pair.b}`);
    }
    if (nearDupes.length > shown.length) {
      console.log(`  …and ${nearDupes.length - shown.length} more`);
    }
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
