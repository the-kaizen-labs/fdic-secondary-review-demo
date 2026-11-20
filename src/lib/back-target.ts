/**
 * How a page's Back control reaches `parent`, its breadcrumb parent, so it always lands where its label says:
 * - `"history"`, the browser's Back, when the entry before this one is the parent (any query), so the trip comes back
 *   with its scroll position and view;
 * - `"push"` when that entry is this same page with other params;
 * - `"replace"` otherwise: a deep link, a new tab, or another site. Replacing keeps the parent's own Back from
 *   returning here.
 */
export function backTarget(current: string, previous: string | null, parent: string): "history" | "push" | "replace" {
  if (!previous) return "replace";
  const here = new URL(current);
  const up = new URL(parent, here);
  let there: URL;
  try {
    there = new URL(previous);
  } catch {
    return "replace";
  }
  if (there.origin !== here.origin) return "replace";
  if (there.pathname === up.pathname) return "history";
  return there.pathname === here.pathname ? "push" : "replace";
}

interface NavigationHistory {
  currentEntry: { index: number } | null;
  entries(): { url: string | null }[];
}

/**
 * The URL the browser's Back returns to: the Navigation API's previous entry, else the referrer while the document is
 * still at the URL it loaded with. Null when unknown or when the tab has a single entry.
 */
export function previousEntryUrl(): string | null {
  if ("navigation" in window) {
    const navigation = window.navigation as NavigationHistory;
    const index = navigation.currentEntry?.index ?? 0;
    return index > 0 ? (navigation.entries()[index - 1]?.url ?? null) : null;
  }
  if (window.history.length <= 1 || !document.referrer) return null;
  const loaded = performance.getEntriesByType("navigation")[0]?.name;
  return loaded === window.location.href ? document.referrer : null;
}
