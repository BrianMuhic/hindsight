/**
 * Export which headlines are used on which day, derived from buildPuzzle so the
 * schedule cannot drift from what players actually see.
 *
 * Usage:
 *   npm run export:schedule
 *   npx tsx scripts/export-schedule.ts --days 30 --out src/content/schedule.json
 */

import { writeFile } from "node:fs/promises";
import path from "node:path";
import { ITEMS } from "../src/content/items";
import { DAYS_PER_CYCLE, buildPuzzle, shiftDateKey } from "../src/lib/daily";

function parseArgs(argv: string[]) {
  const args = {
    days: 30,
    out: path.join("src", "content", "schedule.json"),
    start: "2026-11-22",
  };
  for (let i = 0; i < argv.length; i += 2) {
    const key = argv[i]?.replace(/^--/, "");
    const value = argv[i + 1];
    if (key === "days") args.days = Number(value);
    if (key === "out") args.out = value;
    if (key === "start") args.start = value;
  }
  return args;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const out = path.resolve(args.out);

  const schedule = [];
  const used = new Map<string, string>();
  for (let i = 0; i < args.days; i++) {
    const dateKey = shiftDateKey(args.start, i);
    const puzzle = buildPuzzle(dateKey);
    const rounds = puzzle.rounds.map((item) => ({
      id: item.id,
      text: item.text,
      publication: item.verified ? item.publication : "source" in item ? item.source : null,
      date: item.date,
      verified: item.verified,
    }));
    for (const r of rounds) {
      if (!used.has(r.id)) used.set(r.id, dateKey);
    }
    schedule.push({ dateKey, number: puzzle.number, rounds });
  }

  const payload = {
    generatedAt: new Date().toISOString(),
    start: args.start,
    days: args.days,
    daysPerCycle: DAYS_PER_CYCLE,
    poolSize: ITEMS.length,
    uniqueItemsUsed: used.size,
    firstUseById: Object.fromEntries([...used.entries()].sort()),
    schedule,
  };

  await writeFile(out, `${JSON.stringify(payload, null, 2)}\n`);
  console.log(`Wrote ${out}`);
  console.log(
    `Pool ${ITEMS.length}; cycle ${DAYS_PER_CYCLE} days; exported ${args.days} days using ${used.size} unique items.`,
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
