import { chapters } from "./tour";
import type { GuideStep } from "./types";

/**
 * Guide state shared by the overlay, the Reset demo buttons, and the Guided walkthrough switch. It lives in
 * sessionStorage, so it belongs to one browser tab, and changes are announced with a window event.
 */
export const GUIDE_KEY = "fdic-secondary-review-guide";
export const GUIDE_EVENT = "fdic-guide-change";
export type GuideSaved = { on: boolean; index: number; min?: boolean };

export const guideSteps: (GuideStep & { chapter: number })[] = chapters.flatMap((chapter, c) => chapter.steps.map((step) => ({ ...step, chapter: c })));

export function loadGuide(): GuideSaved {
  try {
    return JSON.parse(sessionStorage.getItem(GUIDE_KEY) ?? "") as GuideSaved;
  } catch {
    return { on: false, index: 0 };
  }
}

export function saveGuide(state: GuideSaved, announce = false) {
  try {
    sessionStorage.setItem(GUIDE_KEY, JSON.stringify(state));
  } catch {}
  if (announce) window.dispatchEvent(new Event(GUIDE_EVENT));
}

export const cleanPath = (p: string) => p.replace(/\/index\.html$/, "").replace(/\/$/, "") || "/";

/** Hosted builds may live under a sub-path; the app's own routes start at the first known segment. */
export const basePath = () => {
  const m = window.location.pathname.match(/^(.*?)\/(sign-in|overview|review-run|queue|case|policy|runs|activity|integrations)(\/|$)/);
  return m?.[1] ?? "";
};

/** True when the browser is on the step's page, including any query the step names (which case is open). */
export function isOn(step: GuideStep) {
  const [path, query] = step.path.split("?");
  if (cleanPath(window.location.pathname.slice(basePath().length)) !== path) return false;
  const here = new URLSearchParams(window.location.search);
  return [...new URLSearchParams(query ?? "")].every(([k, v]) => here.get(k) === v);
}

/** A step's URL under the current host's base path. Static hosts serve each page as a folder, so add the slash. */
export const stepUrl = (go: string) => {
  const [path, query] = go.split("?");
  return `${basePath()}${path!.endsWith("/") ? path : `${path}/`}${query ? `?${query}` : ""}`;
};

/** Loads a step's page (with its reset and persona) unless the presenter is already on it. */
export function openStep(index: number, force = false) {
  const step = guideSteps[Math.max(0, Math.min(index, guideSteps.length - 1))]!;
  if (step.go && (force || !isOn(step))) {
    window.location.assign(stepUrl(step.go));
    return true;
  }
  return false;
}

/** Turns the guide on (resuming where it was) or off, from the Guided walkthrough switch. */
export function setGuideOn(on: boolean) {
  const current = loadGuide();
  const next = { ...current, on, min: false };
  saveGuide(next, true);
  if (on) openStep(next.index);
}

/**
 * Reset demo: fresh data, and if the guide is on, back to its first step. With the guide off, the caller sends the
 * presenter to the usual starting page.
 */
export function restartWithGuide(): boolean {
  const current = loadGuide();
  if (!current.on) return false;
  saveGuide({ on: true, index: 0 }, true);
  openStep(0, true);
  return true;
}
