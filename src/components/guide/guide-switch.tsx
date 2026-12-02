"use client";

import { MousePointerClick } from "lucide-react";
import { useSyncExternalStore } from "react";

import { GUIDE_EVENT, loadGuide, setGuideOn } from "@/demo/guide/control";

function subscribe(callback: () => void) {
  window.addEventListener(GUIDE_EVENT, callback);
  return () => window.removeEventListener(GUIDE_EVENT, callback);
}

/** Whether the guided walkthrough is on in this tab. */
export function useGuideOn() {
  return useSyncExternalStore(
    subscribe,
    () => loadGuide().on,
    () => false,
  );
}

/** The presenter's switch for the guided walkthrough, in the top bar. Turning it on resumes where the guide left off. */
export function GuideSwitch() {
  const on = useGuideOn();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label="Guided walkthrough"
      onClick={() => setGuideOn(!on)}
      className="flex h-8 shrink-0 items-center gap-2 rounded-md border border-stroke-default px-2.5 text-sm hover:bg-surface-secondary focus-visible:outline-2 focus-visible:outline-stroke-focus"
    >
      <MousePointerClick className="size-4" aria-hidden="true" />
      <span className="max-md:hidden">Guided walkthrough</span>
      <span aria-hidden="true" className="relative inline-block h-4 w-7 rounded-full transition-colors" style={{ background: on ? "#003256" : "rgba(128,128,128,0.35)" }}>
        <span className="absolute top-0.5 size-3 rounded-full bg-white shadow transition-all" style={{ left: on ? 14 : 2 }} />
      </span>
      <span className="w-6 text-left font-semibold">{on ? "On" : "Off"}</span>
    </button>
  );
}
