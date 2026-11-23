export type ItemKind = "headline" | "post";
export type Difficulty = "easy" | "medium" | "hard";

interface BaseItem {
  id: string;
  kind: ItemKind;
  /**
   * The text shown to the player. Must contain no year, no full date, and no ordinal that
   * gives the date away. Era clues stay — reasoning from them is the game.
   */
  text: string;
  /**
   * A short deck under the headline (or a beat under a post). Shown before the guess.
   * Same no-year rules as `text` — it is a clue, not a spoiler.
   */
  snippet: string;
  /** ISO date of publication. The year is the answer. */
  date: string;
  /** One line revealed after the guess. This is what makes a wrong guess worth something. */
  context: string;
  difficulty: Difficulty;
}

/**
 * The exact printed wording of a real front page or post. Only these carry a byline on the
 * card, and only these can be cited, so both fields are mandatory.
 */
export interface VerifiedItem extends BaseItem {
  verified: true;
  publication: string;
  /** Where the wording, publication and date were checked. */
  sourceUrl: string;
}

/**
 * A headline-voice summary of a documented event, written to cover eras the verified pool
 * cannot reach yet. Never bylined, because attributing invented wording to a real paper
 * would be a misattribution. `publication?: never` makes that a compile error, not a
 * convention someone has to remember.
 */
export interface RenderedItem extends BaseItem {
  verified: false;
  /** The event this is drawn from, shown as the credit at reveal. */
  source: string;
  publication?: never;
  sourceUrl?: never;
}

export type Item = VerifiedItem | RenderedItem;

/** Shown on the card before the guess. Only a real publication ever qualifies. */
export function itemByline(item: Item): string | null {
  return item.verified ? item.publication : null;
}

/** Shown at reveal: the paper that printed it, or the event it is drawn from. */
export function itemCredit(item: Item): string {
  return item.verified ? item.publication : item.source;
}

export function itemYear(item: Item): number {
  return Number(item.date.slice(0, 4));
}

export function itemDecade(item: Item): number {
  return Math.floor(itemYear(item) / 10) * 10;
}

/**
 * Two headlines from the same paper in one day reads as a themed set rather than a spread
 * of history, so selection treats the publication as a group to avoid.
 */
export function itemGroup(item: Item): string {
  return item.verified ? item.publication : item.id;
}

export type DatePrecision = "day" | "month" | "year";

/**
 * Derived from the shape of the date string rather than declared alongside it, so the two
 * can never disagree. Plenty of the archive is year-certain and day-unknown — Elk Cloner is
 * dated only to "early 1982" by every source that quotes it — and inventing a day to satisfy
 * the schema would print a fabricated fact in a game about real dates.
 */
export function itemDatePrecision(item: Item): DatePrecision {
  const parts = item.date.split("-").length;
  if (parts === 3) return "day";
  return parts === 2 ? "month" : "year";
}

/** Shows exactly as much of the date as the sources actually support. */
export function formatItemDate(item: Item): string {
  const precision = itemDatePrecision(item);
  if (precision === "year") return item.date;

  // Day 1 is a safe stand-in for month precision because the day is never displayed.
  const iso = precision === "month" ? `${item.date}-01` : item.date;
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    ...(precision === "day" ? { day: "numeric" as const } : {}),
    timeZone: "UTC",
  });
}
