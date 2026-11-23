import type { Item } from "./types";
import { VERIFIED_ITEMS } from "./verified";

/**
 * Live pool: real sourced headlines and posts only. Invented renderings stay in
 * `renderings.ts` as an archive but are no longer scheduled into puzzles.
 */
export const ITEMS: readonly Item[] = VERIFIED_ITEMS;

export const VERIFIED_COUNT = VERIFIED_ITEMS.length;

export * from "./types";
