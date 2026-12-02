"use client";

import { ChevronLeft, ChevronRight, List, Minimize2, MousePointerClick, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";

import { GUIDE_EVENT, stepUrl, guideSteps, isOn, loadGuide, saveGuide, type GuideSaved } from "@/demo/guide/control";
import { chapters } from "@/demo/guide/tour";
import type { GuideStep } from "@/demo/guide/types";

import { findTarget } from "./find-target";

type Saved = GuideSaved;
const load = loadGuide;
const save = (state: Saved) => saveGuide(state);

/** Runs a step's helper: types a value into a field the way a person would, so React sees the change. */
function runAssist(step: GuideStep) {
  const fill = step.assist?.fill;
  if (!fill) return;
  const field = findTarget(fill.target);
  if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) {
    const proto = field instanceof HTMLInputElement ? HTMLInputElement.prototype : HTMLTextAreaElement.prototype;
    Object.getOwnPropertyDescriptor(proto, "value")?.set?.call(field, fill.value);
    field.dispatchEvent(new Event("input", { bubbles: true }));
    field.focus();
  }
}

const steps = guideSteps;
// FDIC palette from fdic.gov: dark blue, medium blue, gold, teal and purple.
const TAG_COLOR: Record<string, string> = { "FDIC outcome": "#003256", Value: "#00706c", "12 CFR 330": "#79579f", Measured: "#6b5f35" };
const ACCENT = "#c0ae6a";
const INK = "#003256";

/**
 * The guided walkthrough. Turn it on with ?guide=1 (or ?guide=<chapter id>) and off with ?guide=0. It spotlights the
 * next click, shows what to say and why it matters to FDIC, and advances when the presenter clicks the highlighted
 * control. It reads the same screens as the demo, so every change to the demo shows up here too.
 */
export function GuideOverlay() {
  const pathname = usePathname();
  const [state, setState] = useState<Saved>(() => {
    if (typeof window === "undefined") return { on: false, index: 0 };
    const flag = new URLSearchParams(window.location.search).get("guide");
    let initial = load();
    if (flag === "0") initial = { on: false, index: 0 };
    else if (flag) {
      const chapter = chapters.findIndex((c) => c.id === flag);
      // ?guide=1 resumes a walkthrough in progress, unless the link also resets the data: then it starts over, because a
      // later step would point at state that no longer exists.
      const fresh = new URLSearchParams(window.location.search).get("reset") === "1";
      const resume = flag === "1" && initial.on && !fresh;
      initial = { on: true, index: chapter > 0 ? steps.findIndex((s) => s.chapter === chapter) : resume ? initial.index : 0 };
    }
    save(initial);
    return initial;
  });
  const [rect, setRect] = useState<DOMRect | null>(null);
  const [menu, setMenu] = useState(false);
  const [onPage, setOnPage] = useState(false);
  const targetRef = useRef<HTMLElement | null>(null);
  const stateRef = useRef<Saved>(state);

  const update = useCallback((next: Saved) => {
    save(next);
    setState(next);
    // Tell the Guided walkthrough switch, after this render.
    setTimeout(() => window.dispatchEvent(new Event(GUIDE_EVENT)), 0);
  }, []);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  // Announce the state the page opened with (a ?guide= link), so the switch shows it.
  useEffect(() => {
    window.dispatchEvent(new Event(GUIDE_EVENT));
  }, []);

  // The Guided walkthrough switch and Reset demo change the guide from outside; pick that up.
  useEffect(() => {
    const sync = () => {
      const saved = load();
      setState((current) => (current.on === saved.on && current.index === saved.index && current.min === saved.min ? current : saved));
    };
    window.addEventListener(GUIDE_EVENT, sync);
    return () => window.removeEventListener(GUIDE_EVENT, sync);
  }, []);

  const step = state.on ? steps[Math.min(state.index, steps.length - 1)] : undefined;

  // ?guide=<chapter id> opens that chapter's screen when the link pointed somewhere else.
  useEffect(() => {
    const flag = new URLSearchParams(window.location.search).get("guide");
    const s = steps[stateRef.current.index];
    if (flag && flag !== "1" && flag !== "0" && s?.go && !isOn(s)) window.location.assign(stepUrl(s.go));
  }, []);

  // The URL can change without a new pathname (another case opens), so check the location a few times a second.
  useEffect(() => {
    if (!step) return;
    const check = () => setOnPage(isOn(step));
    check();
    const timer = window.setInterval(check, 200);
    return () => clearInterval(timer);
  }, [step, pathname]);

  const goTo = useCallback(
    (index: number) => {
      const target = steps[Math.max(0, Math.min(index, steps.length - 1))]!;
      update({ ...stateRef.current, on: true, index: steps.indexOf(target) });
      setMenu(false);
      if (target.go && !isOn(target)) window.location.assign(stepUrl(target.go));
    },
    [update],
  );

  const next = useCallback(() => {
    if (!step) return;
    if (step.escapeOnNext) document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    if (state.index >= steps.length - 1) return update({ on: false, index: 0 });
    goTo(state.index + 1);
  }, [step, state.index, goTo, update]);

  // Track the target: find it a few times a second, and measure it every frame so the highlight follows scrolling.
  useEffect(() => {
    targetRef.current = null;
    if (!step || !onPage) return;
    let scrolled = false;
    let frame = 0;
    const find = () => {
      const el = findTarget(step.target);
      targetRef.current = el;
      if (el && !scrolled) {
        scrolled = true;
        el.scrollIntoView({ block: "center", behavior: "smooth" });
      }
    };
    const measure = () => {
      const r = targetRef.current?.getBoundingClientRect() ?? null;
      setRect((prev) => (prev && r && prev.x === r.x && prev.y === r.y && prev.width === r.width && prev.height === r.height ? prev : r));
      frame = requestAnimationFrame(measure);
    };
    const timer = window.setInterval(find, 250);
    const first = window.setTimeout(find, 0);
    frame = requestAnimationFrame(measure);
    return () => {
      clearInterval(timer);
      clearTimeout(first);
      cancelAnimationFrame(frame);
    };
  }, [step, onPage]);

  // Advance when the presenter clicks the highlighted control. On a look step, clicking the next step's control
  // (the dialog's confirm button, say) skips ahead past both, so the guide keeps up with a presenter who moves fast.
  useEffect(() => {
    if (!step) return;
    const onClick = (event: MouseEvent) => {
      if (!(event.target instanceof Node)) return;
      const at = stateRef.current.index;
      const el = step.action === "click" ? targetRef.current : null;
      const ahead = step.action === "look" ? steps[at + 1] : undefined;
      const aheadEl = ahead?.action === "click" && isOn(ahead) ? findTarget(ahead.target) : null;
      const by = el?.contains(event.target) ? 1 : aheadEl?.contains(event.target) ? 2 : 0;
      if (by) setTimeout(() => update({ ...stateRef.current, index: Math.min(at + by, steps.length - 1) }), 0);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [step, update]);

  // Keyboard: arrows move through the tour.
  useEffect(() => {
    if (!state.on) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
      if (event.key === "ArrowRight") next();
      if (event.key === "ArrowLeft") goTo(state.index - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [state, next, goTo]);

  // A handle for the automated check (prototype/videos/guide-check.mjs).
  useEffect(() => {
    (window as unknown as { __fdicGuide?: unknown }).__fdicGuide = {
      index: state.index,
      total: steps.length,
      id: step?.id,
      action: step?.action,
      onPage,
      found: Boolean(onPage && rect),
      next,
      open: () => goTo(state.index),
      clickTarget: () => {
        // A highlighted region (a table cell, say) is clicked through its first control, as a presenter would.
        const t = targetRef.current;
        const control = t?.matches("button, a, [role=button], [role=tab], [role=menuitemradio]") ? t : t?.querySelector<HTMLElement>("button, a");
        (control ?? t)?.click();
      },
      assist: () => step && runAssist(step),
    };
  }, [state, step, onPage, rect, next, goTo]);

  const shown = onPage ? rect : null;
  // The card's real height, so a long talking point never pushes the buttons off a small screen.
  const [cardH, setCardH] = useState(330);
  const resize = useRef<ResizeObserver | null>(null);
  const cardRef = useCallback((el: HTMLElement | null) => {
    resize.current?.disconnect();
    if (!el) return;
    resize.current = new ResizeObserver(() => setCardH(Math.ceil(el.getBoundingClientRect().height)));
    resize.current.observe(el);
  }, []);

  const card = useMemo(() => {
    const W = 400;
    if (typeof window === "undefined") return { left: 24, top: 24 };
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    // The card is never taller than the screen (it scrolls inside), and every placement is kept fully on screen.
    const H = Math.min(cardH, vh - 16);
    const fit = (left: number, top: number) => ({ left: Math.max(8, Math.min(left, vw - W - 8)), top: Math.max(8, Math.min(top, vh - H - 8)) });
    if (!shown) return fit(vw - W - 24, vh - H - 24);
    // Prefer the side with room; fall back to below or above the target.
    if (shown.right + 20 + W <= vw - 16) return fit(shown.right + 20, shown.top);
    if (shown.left - 20 - W >= 16) return fit(shown.left - W - 20, shown.top);
    const below = shown.bottom + 20;
    const top = below + H <= vh ? below : shown.top - H - 20 >= 16 ? shown.top - H - 20 : vh - H - 16;
    return fit(shown.left, top);
  }, [shown, cardH]);

  if (!state.on || !step || typeof document === "undefined") return null;
  const chapter = chapters[step.chapter]!;
  const inChapter = chapter.steps.findIndex((s) => s.id === step.id) + 1;

  const font = "inherit";
  const iconBtn: CSSProperties = { background: "transparent", border: 0, color: "#fff", padding: 4, borderRadius: 4, cursor: "pointer", display: "flex" };
  const navBtn: CSSProperties = { background: "transparent", border: 0, padding: "4px 8px", borderRadius: 4, cursor: "pointer", display: "flex", alignItems: "center", gap: 4, font: `14px ${font}`, color: "#1b1b1b" };

  if (state.min) {
    return createPortal(
      <button
        data-guide-ui
        type="button"
        onClick={() => update({ ...state, min: false })}
        style={{ position: "fixed", right: 16, bottom: 16, zIndex: 10000, pointerEvents: "auto", background: INK, color: "#fff", border: 0, borderRadius: 999, padding: "8px 16px", font: `600 14px ${font}`, boxShadow: "0 8px 24px rgba(0,0,0,.25)", cursor: "pointer" }}
      >
        Guide · step {state.index + 1} of {steps.length}
      </button>,
      document.body,
    );
  }

  return createPortal(
    <div data-guide-ui>
      {shown &&
        (() => {
          const pad = 6;
          const box = { left: shown.left - pad, top: shown.top - pad, right: shown.right + pad, bottom: shown.bottom + pad };
          const dim: CSSProperties = { position: "fixed", zIndex: 9997, pointerEvents: "none", background: "rgba(0, 30, 52, 0.5)" };
          return (
            <>
              <div aria-hidden style={{ ...dim, left: 0, top: 0, right: 0, height: Math.max(0, box.top) }} />
              <div aria-hidden style={{ ...dim, left: 0, top: box.bottom, right: 0, bottom: 0 }} />
              <div aria-hidden style={{ ...dim, left: 0, top: box.top, width: Math.max(0, box.left), height: box.bottom - box.top }} />
              <div aria-hidden style={{ ...dim, left: box.right, top: box.top, right: 0, height: box.bottom - box.top }} />
              <div
                aria-hidden
                style={{ position: "fixed", zIndex: 9998, pointerEvents: "none", borderRadius: 8, left: box.left, top: box.top, width: box.right - box.left, height: box.bottom - box.top, boxShadow: `0 0 0 3px ${ACCENT}, 0 0 0 5px ${INK}` }}
              >
                {step.action === "click" && (
                  <span style={{ position: "absolute", right: -9, top: -9, width: 18, height: 18, borderRadius: 999, background: ACCENT, animation: "fdic-guide-ping 1.2s cubic-bezier(0,0,.2,1) infinite" }} />
                )}
              </div>
            </>
          );
        })()}
      <style>{"@keyframes fdic-guide-ping{75%,100%{transform:scale(2);opacity:0}}"}</style>
      <section
        ref={cardRef}
        aria-label="Guided walkthrough"
        style={{ position: "fixed", zIndex: 10000, pointerEvents: "auto", left: card.left, top: card.top, width: 400, maxHeight: "calc(100vh - 16px)", overflowY: "auto", overflowX: "hidden", background: "#fff", color: "#1b1b1b", borderRadius: 10, boxShadow: "0 24px 60px rgba(0,0,0,.35)", border: "1px solid rgba(0,0,0,.1)", font: `15px/1.45 ${font}`, textAlign: "left" }}
      >
        <header style={{ display: "flex", alignItems: "center", gap: 6, background: INK, color: "#fff", padding: "8px 10px 8px 14px", borderTop: `3px solid ${ACCENT}` }}>
          <p style={{ flex: 1, minWidth: 0, margin: 0, font: `600 11px ${font}`, letterSpacing: ".08em", textTransform: "uppercase", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            {step.chapter + 1}. {chapter.title}
          </p>
          <span style={{ fontSize: 12, opacity: 0.75 }}>
            {inChapter}/{chapter.steps.length}
          </span>
          <button type="button" aria-label="Chapters" onClick={() => setMenu((v) => !v)} style={iconBtn}>
            <List size={16} />
          </button>
          <button type="button" aria-label="Minimize guide" onClick={() => update({ ...state, min: true })} style={iconBtn}>
            <Minimize2 size={16} />
          </button>
          <button type="button" aria-label="Exit guide" onClick={() => update({ ...state, on: false, min: false })} style={iconBtn}>
            <X size={16} />
          </button>
        </header>
        {menu ? (
          <ol style={{ maxHeight: 380, overflowY: "auto", margin: 0, padding: "4px 0", listStyle: "none" }}>
            {chapters.map((c, i) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => goTo(steps.findIndex((s) => s.chapter === i))}
                  style={{ width: "100%", textAlign: "left", background: i === step.chapter ? "#f4f4f4" : "transparent", border: 0, padding: "8px 16px", font: `${i === step.chapter ? 600 : 400} 14px ${font}`, color: "#1b1b1b", cursor: "pointer" }}
                >
                  {i + 1}. {c.title}
                </button>
              </li>
            ))}
          </ol>
        ) : (
          <div style={{ padding: "12px 16px", display: "grid", gap: 10 }}>
            <p style={{ margin: 0, font: `600 18px/1.25 ${font}`, letterSpacing: "-0.01em" }}>{step.title}</p>
            <p style={{ margin: 0, borderLeft: `3px solid ${ACCENT}`, paddingLeft: 12, fontSize: 15, lineHeight: 1.45 }}>{step.say}</p>
            {step.tag && (
              <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.4, color: "#333" }}>
                <span style={{ marginRight: 8, borderRadius: 3, padding: "2px 6px", font: `600 10.5px ${font}`, letterSpacing: ".06em", textTransform: "uppercase", color: "#fff", background: TAG_COLOR[step.tag.kind], whiteSpace: "nowrap" }}>
                  {step.tag.kind}
                </span>
                {step.tag.text}
              </p>
            )}
            {!onPage && step.go ? (
              <button type="button" onClick={() => goTo(state.index)} style={{ background: INK, color: "#fff", border: 0, borderRadius: 6, padding: "8px 12px", font: `600 14px ${font}`, cursor: "pointer" }}>
                Open this screen
              </button>
            ) : step.action === "click" ? (
              <p style={{ margin: 0, display: "flex", alignItems: "center", gap: 8, font: `600 13.5px ${font}`, color: "#0d6191" }}>
                <MousePointerClick size={16} /> {shown ? "Click the highlighted control to continue." : "Scroll or wait for the highlighted control."}
              </p>
            ) : null}
            {step.assist && onPage && (
              <button
                type="button"
                onClick={() => runAssist(step)}
                style={{ justifySelf: "start", background: "#fff", color: "#1b1b1b", border: `1px solid ${INK}`, borderRadius: 6, padding: "6px 12px", font: `600 13.5px ${font}`, cursor: "pointer" }}
              >
                {step.assist.label}
              </button>
            )}
          </div>
        )}
        <footer style={{ display: "flex", alignItems: "center", justifyContent: "space-between", borderTop: "1px solid rgba(0,0,0,.1)", padding: "6px 10px" }}>
          <button type="button" disabled={state.index === 0} onClick={() => goTo(state.index - 1)} style={{ ...navBtn, opacity: state.index === 0 ? 0.4 : 1 }}>
            <ChevronLeft size={16} /> Back
          </button>
          <span style={{ fontSize: 12, color: "#646464" }}>
            Step {state.index + 1} of {steps.length}
          </span>
          <button type="button" onClick={next} style={{ ...navBtn, fontWeight: 600 }}>
            {state.index >= steps.length - 1 ? "Finish" : step.action === "click" ? "Skip" : "Next"} <ChevronRight size={16} />
          </button>
        </footer>
      </section>
    </div>,
    document.body,
  );
}
