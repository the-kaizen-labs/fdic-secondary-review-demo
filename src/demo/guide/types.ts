/** Where the guide points: a CSS selector, or visible text, or an aria-label prefix, narrowed by role and scope. */
export type GuideTarget = {
  css?: string;
  text?: string;
  label?: string;
  role?: "button" | "link" | "heading" | "tab" | "menuitem" | "any";
  /** Match text that starts with `text` instead of equal to it. */
  prefix?: boolean;
  /** Only look inside elements matching this selector (an open dialog, a section). */
  within?: string;
};

export type GuideTagKind = "FDIC outcome" | "Value" | "12 CFR 330" | "Measured";

export type GuideStep = {
  id: string;
  /** Pathname this step lives on, without trailing slash. A query such as `/case?id=SR-101` must also match. */
  path: string;
  /** Full URL to load when the presenter jumps here or presses Next from another page. */
  go?: string;
  target?: GuideTarget;
  /** click: advance when the presenter clicks the target. look: advance with Next. */
  action: "click" | "look";
  title: string;
  /** What to say, in the presenter's words. */
  say: string;
  tag?: { kind: GuideTagKind; text: string };
  /** Press Escape before moving on (closes a dialog or menu). */
  escapeOnNext?: boolean;
  /** A helper button, for steps with typing. */
  assist?: { label: string; fill?: { target: GuideTarget; value: string } };
};

export type GuideChapter = { id: string; title: string; steps: GuideStep[] };
