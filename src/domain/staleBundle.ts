/**
 * The web app loads each page's code when it opens. After a new version is published, a tab that was already open
 * asks for files that no longer exist. Reloading gets the new version, but only once a minute, so a page that really
 * can't load (offline, blocked) shows an error and never loops.
 */
const KEY = "dynorex:reloaded-at";
const AGAIN_AFTER_MS = 60_000;

export const isPageLoadError = (error: unknown) => (error as { name?: unknown } | null)?.name === "AsyncRequireError";

/** True at most once a minute, and remembers that it said so. */
export function claimReload(store: Pick<Storage, "getItem" | "setItem">, now: number): boolean {
  try {
    const last = Number(store.getItem(KEY) ?? 0);
    if (now - last < AGAIN_AFTER_MS) return false;
    store.setItem(KEY, String(now));
    return true;
  } catch {
    return false; // no storage, no way to stop a loop
  }
}
