#!/usr/bin/env node
/**
 * Ingest curated real headlines from scripts/seeds/headlines.json into candidates/.
 * Seeds that already include exact wording set needsTranscription: false, but still
 * remain candidates until promote-candidate.mjs writes them into verified.ts.
 *
 * Usage:
 *   node scripts/ingest-curated.mjs
 *   node scripts/ingest-curated.mjs --seeds scripts/seeds/headlines.json
 */

import { readFile } from "node:fs/promises";
import path from "node:path";
import {
  buildDedupeSet,
  loadAllCandidates,
  loadVerifiedIndex,
  makeCandidate,
  slugify,
  writeCandidateBatch,
} from "./lib/candidates.mjs";

function parseArgs(argv) {
  const args = { seeds: path.join("scripts", "seeds", "headlines.json") };
  for (let i = 0; i < argv.length; i += 2) {
    const key = argv[i]?.replace(/^--/, "");
    const value = argv[i + 1];
    if (key === "seeds") args.seeds = value;
  }
  return args;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const seeds = JSON.parse(await readFile(args.seeds, "utf8"));
  if (!Array.isArray(seeds)) throw new Error("seeds file must be a JSON array");

  const dedupe = buildDedupeSet(await loadAllCandidates(), await loadVerifiedIndex());
  const candidates = [];
  let skipped = 0;

  for (const seed of seeds) {
    const id = seed.id || slugify(`${seed.publication}-${seed.date}-${seed.text?.slice(0, 40)}`);
    const proposedText = seed.text?.trim();
    if (!proposedText) {
      console.warn(`  ✗ ${id}: missing text`);
      continue;
    }

    const draft = makeCandidate({
      id,
      status: "candidate",
      genre: seed.genre,
      kind: seed.kind ?? "headline",
      proposedText,
      publication: seed.publication,
      date: seed.date,
      sourceUrl: seed.sourceUrl,
      license: seed.license ?? "single headline with attribution; verify license before launch",
      needsTranscription: false,
      notes: seed.notes,
      snippet: seed.snippet,
      context: seed.context,
      difficulty: seed.difficulty,
    });

    if (isDuplicateSafe(draft, dedupe)) {
      skipped += 1;
      continue;
    }

    candidates.push(draft);
    dedupe.ids.add(draft.id);
    dedupe.urls.add(draft.sourceUrl);
  }

  if (candidates.length === 0) {
    console.log(`No new curated candidates (${skipped} skipped as duplicates).`);
    return;
  }

  const stamp = new Date().toISOString().slice(0, 10);
  const outPath = await writeCandidateBatch(`curated_${stamp}.json`, candidates);
  const withLeak = candidates.filter((c) => c.leakedYears.length > 0).length;
  console.log(`Wrote ${candidates.length} curated candidates to ${path.relative(process.cwd(), outPath)}`);
  console.log(`Skipped ${skipped} duplicates. ${withLeak} still contain a year in the proposed text.`);
}

function isDuplicateSafe(candidate, dedupe) {
  return dedupe.ids.has(candidate.id) || dedupe.urls.has(candidate.sourceUrl);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
