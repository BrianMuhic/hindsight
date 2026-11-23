/**
 * Chronicling America (Library of Congress) harvest helpers.
 * OCR is review-only; humans transcribe before promotion.
 */

import {
  makeCandidate,
  slugify,
  writeCandidateBatch,
} from "./candidates.mjs";

const SEARCH_BASE = "https://www.loc.gov/collections/chronicling-america/";
export const REQUEST_DELAY_MS = 1500;
const USER_AGENT = "Hindsight/0.1 (daily game; content research)";

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function getJson(url) {
  const response = await fetch(url, { headers: { "User-Agent": USER_AGENT } });
  if (!response.ok) throw new Error(`${response.status} ${response.statusText} for ${url}`);
  return response.json();
}

export function searchUrl({ phrase, start, end, limit }) {
  const params = new URLSearchParams({
    searchType: "advanced",
    dl: "page",
    start_date: start,
    end_date: end,
    c: String(Math.min(Math.max(limit, 1), 100)),
    sp: "1",
    fo: "json",
  });
  if (phrase) {
    params.set("qs", phrase);
    params.set("ops", "PHRASE");
  }
  return `${SEARCH_BASE}?${params}`;
}

/** Results are titled "Image 1 of <Paper> (<City>), <Date>"; page 1 is the front page. */
export function parseResult(result) {
  const title = result.title ?? "";
  const match = /^Image (\d+) of (.+?) \(([^)]*)\),/.exec(title);
  if (!match) return null;
  return {
    sequence: Number(match[1]),
    publication: match[2].trim(),
    place: match[3].trim(),
    date: result.date,
    pageUrl: (result.id ?? "").replace(/^http:/, "https:"),
  };
}

const BOILERPLATE =
  /^(established|price|vol|whole number|entered|copyright|the weather|weather|single cop)/i;
const MASTHEAD_FURNITURE = /(\byear\b[^a-z]*\bno\b|\bno\.?\s*\d+)/i;

function looksLikeDateLine(line) {
  return (
    /\b(january|february|march|april|may|june|july|august|september|october|november|december)\b/i.test(
      line,
    ) ||
    /\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i.test(line) ||
    /\b\d{4}\b/.test(line)
  );
}

function looksLikeGarbage(line) {
  const letters = line.replace(/[^A-Za-z]/g, "");
  if (letters.length < 6) return true;
  const vowels = (letters.match(/[AEIOUaeiou]/g) ?? []).length;
  return vowels / letters.length < 0.25;
}

export function guessHeadline(fullText) {
  const lines = fullText
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  const caps = [];
  for (const line of lines.slice(0, 40)) {
    const letters = line.replace(/[^A-Za-z]/g, "");
    if (letters.length < 4) continue;
    if (BOILERPLATE.test(line) || MASTHEAD_FURNITURE.test(line)) continue;
    if (looksLikeDateLine(line) || looksLikeGarbage(line)) continue;

    if (letters === letters.toUpperCase()) {
      caps.push(line);
    } else if (caps.length > 0) {
      break;
    }
  }

  return caps.slice(0, 4).join(" ").replace(/\s+/g, " ").replace(/[=.]+$/, "").trim();
}

export async function fetchFullText(pageUrl) {
  const item = await getJson(`${pageUrl}${pageUrl.includes("?") ? "&" : "?"}fo=json`);
  const resource = item.resource ?? {};
  if (!resource.fulltext_file) return { fullText: "", resource };

  const payload = await getJson(resource.fulltext_file);
  const first = Object.values(payload)[0] ?? {};
  return { fullText: first.full_text ?? "", resource };
}

/**
 * Harvest front pages for one query. Skips ids/urls already in `dedupe`.
 * Mutates `dedupe` as new candidates are accepted.
 */
export async function harvestChronamQuery(
  { phrase, start, end, limit, genre },
  dedupe,
) {
  const search = await getJson(searchUrl({ phrase, start, end, limit }));
  const frontPages = (search.results ?? [])
    .map(parseResult)
    .filter((result) => result && result.sequence === 1)
    .slice(0, limit);

  const candidates = [];
  for (const page of frontPages) {
    const id = slugify(`${page.publication}-${page.date}`);
    if (dedupe.ids.has(id) || dedupe.urls.has(page.pageUrl)) {
      console.log(`  · skip duplicate ${page.publication} ${page.date}`);
      continue;
    }

    await sleep(REQUEST_DELAY_MS);
    try {
      const { fullText, resource } = await fetchFullText(page.pageUrl);
      const headline = guessHeadline(fullText);
      const candidate = makeCandidate({
        id,
        status: "candidate",
        genre: genre ?? ["culture"],
        kind: "headline",
        headlineGuess: headline,
        needsTranscription: true,
        publication: page.publication,
        place: page.place,
        date: page.date,
        sourceUrl: page.pageUrl,
        imageUrl: resource.image ?? null,
        license: "public domain (US Chronicling America newspaper)",
        ocrExcerpt: fullText.slice(0, 600),
        notes: phrase ? `Chronam phrase search: ${phrase}` : "Chronam date-range harvest",
      });
      candidates.push(candidate);
      dedupe.ids.add(candidate.id);
      dedupe.urls.add(candidate.sourceUrl);
      console.log(`  ✓ ${page.publication} ${page.date} — "${headline.slice(0, 60)}"`);
    } catch (error) {
      console.warn(`  ✗ ${page.publication} ${page.date}: ${error.message}`);
    }
  }

  return {
    resultCount: search.results?.length ?? 0,
    frontPageCount: frontPages.length,
    candidates,
  };
}

export async function writeChronamBatch(start, end, phrase, candidates) {
  const name = `${start}_${end}${phrase ? `_${slugify(phrase)}` : ""}.json`;
  return writeCandidateBatch(name, candidates);
}
