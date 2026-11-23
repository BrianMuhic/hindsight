#!/usr/bin/env node
/**
 * Promote ready candidates into src/content/verified.ts.
 *
 * A candidate is ready when it has proposedText (or --text), snippet, context, difficulty,
 * https sourceUrl, and no year leaks in text/snippet.
 *
 * Usage:
 *   node scripts/promote-candidate.mjs --id apple-iphone --text "..." --snippet "..." --context "..." --difficulty easy
 *   node scripts/promote-candidate.mjs --all-ready
 *   node scripts/promote-candidate.mjs --from-seeds scripts/seeds/headlines.json
 */

import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  CANDIDATES_DIR,
  VERIFIED_PATH,
  findYears,
  loadAllCandidates,
  loadVerifiedIndex,
  makeCandidate,
  slugify,
} from "./lib/candidates.mjs";

function parseArgs(argv) {
  const args = {
    id: null,
    text: null,
    snippet: null,
    context: null,
    difficulty: null,
    allReady: false,
    fromSeeds: null,
    dryRun: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token === "--all-ready") args.allReady = true;
    else if (token === "--dry-run") args.dryRun = true;
    else if (token.startsWith("--")) {
      const key = token.replace(/^--/, "");
      const value = argv[++i];
      if (key === "from-seeds") args.fromSeeds = value;
      else if (key in args || ["id", "text", "snippet", "context", "difficulty"].includes(key)) {
        args[key.replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = value;
        // map kebab to camel for known flags
        if (key === "id") args.id = value;
        if (key === "text") args.text = value;
        if (key === "snippet") args.snippet = value;
        if (key === "context") args.context = value;
        if (key === "difficulty") args.difficulty = value;
      }
    }
  }
  return args;
}

function assertPromotable({ id, text, snippet, context, difficulty, sourceUrl, publication, date }) {
  const errors = [];
  if (!id) errors.push("id required");
  if (!text?.trim()) errors.push("text required");
  if (!snippet?.trim()) errors.push("snippet required");
  if (!context?.trim()) errors.push("context required");
  if (!["easy", "medium", "hard"].includes(difficulty)) {
    errors.push("difficulty must be easy|medium|hard");
  }
  if (!publication) errors.push("publication required");
  if (!date) errors.push("date required");
  if (!String(sourceUrl ?? "").startsWith("https://")) errors.push("https sourceUrl required");
  const textYears = findYears(text);
  const snippetYears = findYears(snippet);
  if (textYears.length) errors.push(`text leaks year(s): ${textYears.join(", ")}`);
  if (snippetYears.length) errors.push(`snippet leaks year(s): ${snippetYears.join(", ")}`);
  return errors;
}

function formatVerifiedItem(item) {
  const esc = (s) => JSON.stringify(s);
  const lines = [
    "  {",
    `    id: ${esc(item.id)},`,
    `    kind: ${esc(item.kind)},`,
    `    text: ${esc(item.text)},`,
    `    snippet: ${esc(item.snippet)},`,
    `    publication: ${esc(item.publication)},`,
    `    date: ${esc(item.date)},`,
    `    context:`,
    `      ${esc(item.context)},`,
    `    difficulty: ${esc(item.difficulty)},`,
    `    verified: true,`,
    `    sourceUrl: ${esc(item.sourceUrl)},`,
    "  },",
  ];
  return lines.join("\n");
}

async function appendVerified(items, dryRun) {
  if (items.length === 0) {
    console.log("Nothing to promote.");
    return;
  }

  const block = items.map(formatVerifiedItem).join("\n");
  if (dryRun) {
    console.log(block);
    console.log(`\n(dry run) would promote ${items.length} item(s)`);
    return;
  }

  let src = await readFile(VERIFIED_PATH, "utf8");
  const insertAt = src.lastIndexOf("];");
  if (insertAt < 0) throw new Error("Could not find end of VERIFIED_ITEMS array");
  src = `${src.slice(0, insertAt)}${block}\n${src.slice(insertAt)}`;
  await writeFile(VERIFIED_PATH, src);
  console.log(`Promoted ${items.length} item(s) into ${path.relative(process.cwd(), VERIFIED_PATH)}`);
}

async function markCandidatesPromoted(ids) {
  const { readdir } = await import("node:fs/promises");
  const files = (await readdir(CANDIDATES_DIR)).filter((f) => f.endsWith(".json"));
  const idSet = new Set(ids);
  for (const file of files) {
    const full = path.join(CANDIDATES_DIR, file);
    const raw = await readFile(full, "utf8");
    const parsed = JSON.parse(raw);
    const list = Array.isArray(parsed) ? parsed : [parsed];
    let changed = false;
    for (const c of list) {
      if (idSet.has(c.id) && c.status !== "promoted") {
        c.status = "promoted";
        changed = true;
      }
    }
    if (changed) await writeFile(full, `${JSON.stringify(list, null, 2)}\n`);
  }
}

function seedToItem(seed, verified) {
  const id = seed.id || slugify(`${seed.publication}-${seed.date}`);
  if (verified.ids.has(id)) return null;
  const item = {
    id,
    kind: seed.kind === "post" ? "post" : "headline",
    text: seed.text?.trim(),
    snippet: seed.snippet?.trim(),
    publication: seed.publication,
    date: seed.date,
    context: seed.context?.trim(),
    difficulty: seed.difficulty,
    sourceUrl: String(seed.sourceUrl ?? "").replace(/^http:/, "https:"),
  };
  const errors = assertPromotable(item);
  if (errors.length) {
    console.warn(`  ✗ ${id}: ${errors.join("; ")}`);
    return null;
  }
  return item;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const verified = await loadVerifiedIndex();
  /** @type {ReturnType<typeof seedToItem>[]} */
  const toPromote = [];

  if (args.fromSeeds) {
    const seeds = JSON.parse(await readFile(args.fromSeeds, "utf8"));
    for (const seed of seeds) {
      const item = seedToItem(seed, verified);
      if (!item) continue;
      toPromote.push(item);
      verified.ids.add(item.id);
    }
  } else if (args.allReady) {
    const candidates = await loadAllCandidates();
    for (const c of candidates) {
      if (c.status === "promoted" || c.status === "rejected") continue;
      if (verified.ids.has(c.id)) continue;
      const item = {
        id: c.id,
        kind: c.kind === "post" ? "post" : "headline",
        text: (c.proposedText || args.text || "").trim(),
        snippet: (c.snippet || "").trim(),
        publication: c.publication,
        date: c.date,
        context: (c.context || "").trim(),
        difficulty: c.difficulty,
        sourceUrl: c.sourceUrl,
      };
      const errors = assertPromotable(item);
      if (errors.length) continue;
      toPromote.push(item);
      verified.ids.add(item.id);
    }
  } else if (args.id) {
    const candidates = await loadAllCandidates();
    const c = candidates.find((x) => x.id === args.id);
    if (!c) throw new Error(`candidate not found: ${args.id}`);
    const item = {
      id: c.id,
      kind: c.kind === "post" ? "post" : "headline",
      text: (args.text || c.proposedText || "").trim(),
      snippet: (args.snippet || c.snippet || "").trim(),
      publication: c.publication,
      date: c.date,
      context: (args.context || c.context || "").trim(),
      difficulty: args.difficulty || c.difficulty,
      sourceUrl: c.sourceUrl,
    };
    const errors = assertPromotable(item);
    if (errors.length) {
      console.error(errors.join("\n"));
      process.exit(1);
    }
    toPromote.push(item);
  } else {
    console.error("Provide --id, --all-ready, or --from-seeds <path>");
    process.exit(1);
  }

  await appendVerified(toPromote, args.dryRun);
  if (!args.dryRun && toPromote.length) {
    await markCandidatesPromoted(toPromote.map((i) => i.id));
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
