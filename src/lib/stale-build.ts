/**
 * After a new version of the site goes live, a tab that was already open still runs the old code. Its next
 * navigation or button press can then ask for files or server actions that no longer exist. A reload fixes it,
 * so these errors trigger one automatic reload instead of an error screen.
 */
const STALE = /ChunkLoadError|Loading (CSS )?chunk [\w-]+ failed|Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed|Server Action .* was not found|Failed to find Server Action|deployment.*(skew|mismatch)/i;

export function isStaleBuildError(err: unknown): boolean {
  if (!err) return false;
  const e = err as { name?: string; message?: string };
  return STALE.test(`${e.name ?? ""} ${e.message ?? String(err)}`);
}

const KEY = "sc-stale-reload";

/** Reloads the page, at most once every 30 seconds, so a real, lasting error can't cause a reload loop. Returns whether it reloaded. */
export function reloadOnce(): boolean {
  try {
    const last = Number(sessionStorage.getItem(KEY) ?? 0);
    if (Date.now() - last < 30_000) return false;
    sessionStorage.setItem(KEY, String(Date.now()));
  } catch {
    // Storage blocked (private mode): still reload once; the in-memory flag below prevents a loop on this page.
    if ((window as { __scReloaded?: boolean }).__scReloaded) return false;
    (window as { __scReloaded?: boolean }).__scReloaded = true;
  }
  window.location.reload();
  return true;
}
