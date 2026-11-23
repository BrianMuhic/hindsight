/**
 * Shared candidate helpers for Chronam + curated ingest.
 * Candidates never auto-publish into the live pool.
 */

import { readdir, readFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

export const CANDIDATES_DIR = path.join(process.cwd(), "src/content/candidates");
export const VERIFIED_PATH = path.join(process.cwd(), "src/content/verified.ts");

export const GENRES = Object.freeze([
  "technology",
  "politics",
  "science",
  "sports",
  "culture",
  "business",
  "oddities",
]);

const YEAR_RE = /\b(1[89]\d{2}|20\d{2})\b/g;

export function findYears(text) {
  return [...new Set(String(text ?? "").match(YEAR_RE) ?? [])];
}

export function slugify(value) {
  return String(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);
}

export function normalizeGenres(input) {
  const list = Array.isArray(input) ? input : input ? [input] : [];
  const normalized = [
    ...new Set(
      list
        .map((g) => String(g).toLowerCase().trim())
        .filter((g) => GENRES.includes(g)),
    ),
  ];
  return normalized.length > 0 ? normalized : ["culture"];
}

/**
 * @typedef {object} Candidate
 * @property {string} id
 * @property {"candidate"|"approved"|"rejected"|"promoted"} status
 * @property {string[]} genre
 * @property {"headline"|"post"} kind
 * @property {string} [proposedText] Exact wording when already known.
 * @property {string} [headlineGuess] OCR / discovery guess only.
 * @property {string} publication
 * @property {string} date ISO date (day, month, or year precision).
 * @property {string} sourceUrl
 * @property {string} license
 * @property {boolean} needsTranscription
 * @property {string[]} leakedYears
 * @property {string|null} [imageUrl]
 * @property {string} [ocrExcerpt]
 * @property {string} [place]
 * @property {string} [notes]
 * @property {string} [snippet]
 * @property {string} [context]
 * @property {"easy"|"medium"|"hard"} [difficulty]
 */

/** @returns {Candidate} */
export function makeCandidate(partial) {
  const proposedText = partial.proposedText?.trim() || undefined;
  const headlineGuess = partial.headlineGuess?.trim() || undefined;
  const textForLeak = proposedText || headlineGuess || "";
  const sourceUrl = String(partial.sourceUrl ?? "").replace(/^http:/, "https:");

  if (!partial.id) throw new Error("candidate requires id");
  if (!partial.publication) throw new Error(`${partial.id}: publication required`);
  if (!partial.date) throw new Error(`${partial.id}: date required`);
  if (!sourceUrl.startsWith("https://")) {
    throw new Error(`${partial.id}: sourceUrl must be https`);
  }

  return {
    id: partial.id,
    status: partial.status ?? "candidate",
    genre: normalizeGenres(partial.genre),
    kind: partial.kind === "post" ? "post" : "headline",
    ...(proposedText ? { proposedText } : {}),
    ...(headlineGuess ? { headlineGuess } : {}),
    publication: partial.publication,
    date: partial.date,
    sourceUrl,
    license: partial.license ?? "attribution required; verify before publish",
    needsTranscription: Boolean(partial.needsTranscription),
    leakedYears: findYears(textForLeak),
    imageUrl: partial.imageUrl ?? null,
    ...(partial.ocrExcerpt ? { ocrExcerpt: partial.ocrExcerpt } : {}),
    ...(partial.place ? { place: partial.place } : {}),
    ...(partial.notes ? { notes: partial.notes } : {}),
    ...(partial.snippet ? { snippet: partial.snippet } : {}),
    ...(partial.context ? { context: partial.context } : {}),
    ...(partial.difficulty ? { difficulty: partial.difficulty } : {}),
  };
}

export async function loadAllCandidates() {
  await mkdir(CANDIDATES_DIR, { recursive: true });
  const files = (await readdir(CANDIDATES_DIR)).filter((f) => f.endsWith(".json"));
  /** @type {Candidate[]} */
  const all = [];
  for (const file of files) {
    const raw = await readFile(path.join(CANDIDATES_DIR, file), "utf8");
    const parsed = JSON.parse(raw);
    const list = Array.isArray(parsed) ? parsed : [parsed];
    for (const item of list) all.push(item);
  }
  return all;
}

export async function loadVerifiedIndex() {
  const src = await readFile(VERIFIED_PATH, "utf8");
  const ids = new Set([...src.matchAll(/\bid:\s*"([^"]+)"/g)].map((m) => m[1]));
  const urls = new Set(
    [...src.matchAll(/sourceUrl:\s*\n?\s*"([^"]+)"/g)].map((m) => m[1]),
  );
  // Also catch SUN_FIFTY and single-line sourceUrl
  for (const m of src.matchAll(/sourceUrl:\s*([A-Z_]+|"[^"]+")/g)) {
    const token = m[1];
    if (token.startsWith('"')) urls.add(token.slice(1, -1));
  }
  return { ids, urls };
}

export function buildDedupeSet(candidates, verified) {
  const ids = new Set(verified.ids);
  const urls = new Set(verified.urls);
  for (const c of candidates) {
    if (c.id) ids.add(c.id);
    if (c.sourceUrl) urls.add(c.sourceUrl);
  }
  return { ids, urls };
}

export function isDuplicate(candidate, dedupe) {
  return dedupe.ids.has(candidate.id) || dedupe.urls.has(candidate.sourceUrl);
}

export async function writeCandidateBatch(filename, candidates) {
  await mkdir(CANDIDATES_DIR, { recursive: true });
  const outPath = path.join(CANDIDATES_DIR, filename);
  await writeFile(outPath, `${JSON.stringify(candidates, null, 2)}\n`);
  return outPath;
}
