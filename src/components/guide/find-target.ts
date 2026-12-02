import type { GuideTarget } from "@/demo/guide/types";

const norm = (s: string | null | undefined) => (s ?? "").replace(/\s+/g, " ").trim();

function visible(el: Element) {
  const rect = el.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return false;
  const style = getComputedStyle(el);
  return style.visibility !== "hidden" && style.display !== "none";
}

const ROLE_SELECTOR: Record<NonNullable<GuideTarget["role"]>, string> = {
  button: "button, [role=button], input[type=submit]",
  link: "a[href]",
  heading: "h1, h2, h3, h4, legend, [role=heading]",
  tab: "[role=tab]",
  menuitem: "[role=menuitem], [role=menuitemradio], [role=menuitemcheckbox]",
  any: "body *",
};

/** Finds the element a guide step points at, ignoring the guide's own UI. Returns the deepest visible match. */
export function findTarget(target: GuideTarget | undefined): HTMLElement | null {
  if (!target || typeof document === "undefined") return null;
  const ok = (el: Element) => !el.closest("[data-guide-ui]") && (!target.within || Boolean(el.closest(target.within)));
  if (target.css) {
    return Array.from(document.querySelectorAll<HTMLElement>(target.css)).find((el) => ok(el) && visible(el)) ?? null;
  }
  const candidates = Array.from(document.querySelectorAll<HTMLElement>(ROLE_SELECTOR[target.role ?? "any"])).filter(ok);
  const matches = candidates.filter((el) => {
    if (target.label) return norm(el.getAttribute("aria-label")).startsWith(target.label);
    const text = norm(el.textContent);
    return target.prefix ? text.startsWith(target.text ?? "") : text === norm(target.text);
  });
  // Deepest match: drop any element that contains another match.
  const deepest = matches.filter((el) => !matches.some((other) => other !== el && el.contains(other)));
  return deepest.find(visible) ?? null;
}
