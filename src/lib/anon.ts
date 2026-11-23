const ANON_KEY = "hindsight:anon";

function createId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `anon-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Stable guest id for community stats. Created once per browser. */
export function getAnonId(): string {
  if (typeof window === "undefined") return "server";
  try {
    const existing = window.localStorage.getItem(ANON_KEY);
    if (existing && existing.length >= 8) return existing;
    const id = createId();
    window.localStorage.setItem(ANON_KEY, id);
    return id;
  } catch {
    return createId();
  }
}
