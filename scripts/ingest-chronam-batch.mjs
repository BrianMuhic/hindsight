#!/usr/bin/env node
/**
 * Genre-seeded Chronicling America harvest. Runs each query in
 * scripts/seeds/chronam-queries.json (or --seeds <path>), deduping against
 * existing candidates and verified items.
 *
 * Usage:
 *   node scripts/ingest-chronam-batch.mjs
 *   node scripts/ingest-chronam-batch.mjs --seeds scripts/seeds/chronam-queries.json --max-queries 5
 */

import { readFile } from "node:fs/promises";
import path from "node:path";
import {
  buildDedupeSet,
  loadAllCandidates,
  loadVerifiedIndex,
  slugify,
  writeCandidateBatch,
} from "./lib/candidates.mjs";
import { harvestChronamQuery, sleep, REQUEST_DELAY_MS } from "./lib/chronam.mjs";

function parseArgs(argv) {
  const args = {
    seeds: path.join("scripts", "seeds", "chronam-queries.json"),
    maxQueries: Infinity,
  };
  for (let i = 0; i < argv.length; i += 2) {
    const key = argv[i]?.replace(/^--/, "");
    const value = argv[i + 1];
    if (key === "seeds") args.seeds = value;
    if (key === "max-queries") args.maxQueries = Number(value);
  }
  return args;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const queries = JSON.parse(await readFile(args.seeds, "utf8"));
  const selected = queries.slice(0, args.maxQueries);

  const dedupe = buildDedupeSet(await loadAllCandidates(), await loadVerifiedIndex());
  const allNew = [];

  console.log(`Running ${selected.length} Chronam queries (delay ${REQUEST_DELAY_MS}ms)…`);

  for (let i = 0; i < selected.length; i++) {
    const q = selected[i];
    console.log(
      `\n[${i + 1}/${selected.length}] ${q.genre} — "${q.phrase}" (${q.start} .. ${q.end})`,
    );
    const { candidates } = await harvestChronamQuery(
      {
        phrase: q.phrase,
        start: q.start,
        end: q.end,
        limit: q.limit ?? 3,
        genre: q.genre,
      },
      dedupe,
    );
    allNew.push(...candidates);
    if (i < selected.length - 1) await sleep(REQUEST_DELAY_MS);
  }

  if (allNew.length === 0) {
    console.log("\nNo new candidates.");
    return;
  }

  const stamp = new Date().toISOString().slice(0, 10);
  const outPath = await writeCandidateBatch(
    `chronam-batch_${stamp}_${slugify(String(Date.now()).slice(-6))}.json`,
    allNew,
  );
  console.log(
    `\nWrote ${allNew.length} new candidates to ${path.relative(process.cwd(), outPath)}`,
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
