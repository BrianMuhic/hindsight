#!/usr/bin/env node
/**
 * Step 1 of the content pipeline in PLAN.md §5: harvest real front pages from Chronicling
 * America (Library of Congress) into reviewable candidates.
 *
 * Usage:
 *   node scripts/ingest-chronam.mjs --start 1912-04-16 --end 1912-04-17 --limit 5
 *   node scripts/ingest-chronam.mjs --phrase "titanic sinks" --start 1912-04-15 --end 1912-04-20 --genre technology
 *
 * The Library asks for considerate use, so requests are serialised with a delay.
 */

import path from "node:path";
import {
  buildDedupeSet,
  loadAllCandidates,
  loadVerifiedIndex,
} from "./lib/candidates.mjs";
import { harvestChronamQuery, writeChronamBatch } from "./lib/chronam.mjs";

function parseArgs(argv) {
  const args = { limit: 10, phrase: null, start: null, end: null, genre: "culture" };
  for (let i = 0; i < argv.length; i += 2) {
    const key = argv[i]?.replace(/^--/, "");
    const value = argv[i + 1];
    if (key && value !== undefined) args[key] = key === "limit" ? Number(value) : value;
  }
  if (!args.start || !args.end) {
    console.error("Both --start and --end (YYYY-MM-DD) are required.");
    process.exit(1);
  }
  return args;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  console.log(
    `Searching ${args.start} .. ${args.end}${args.phrase ? ` for "${args.phrase}"` : ""} [${args.genre}]`,
  );

  const dedupe = buildDedupeSet(await loadAllCandidates(), await loadVerifiedIndex());
  const { resultCount, frontPageCount, candidates } = await harvestChronamQuery(
    {
      phrase: args.phrase,
      start: args.start,
      end: args.end,
      limit: args.limit,
      genre: args.genre,
    },
    dedupe,
  );

  console.log(`${resultCount} results, ${frontPageCount} front pages, ${candidates.length} new.`);
  if (candidates.length === 0) return;

  const outPath = await writeChronamBatch(args.start, args.end, args.phrase, candidates);
  const needingScrub = candidates.filter((c) => c.leakedYears.length > 0).length;
  console.log(`\nWrote ${candidates.length} candidates to ${path.relative(process.cwd(), outPath)}`);
  console.log(`${needingScrub} need a year scrubbed before they can be used.`);
  console.log("All candidates require human transcription against the scan before promotion.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
