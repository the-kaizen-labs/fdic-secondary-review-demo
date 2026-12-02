"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

import { basePath } from "@/demo/guide/control";

const BUILD = process.env.NEXT_PUBLIC_BUILD_ID;
const RELOADED = "fdic-secondary-review-reloaded-for";

/** Loads the same page from the newest deploy. The v= parameter makes the host's CDN skip its cached copy. */
function reloadInto(build: string) {
  try {
    if (sessionStorage.getItem(RELOADED) === build) return; // tried once already; never loop
    sessionStorage.setItem(RELOADED, build);
  } catch {
    return;
  }
  const url = new URL(window.location.href);
  url.searchParams.set("v", build);
  window.location.replace(url.toString());
}

/**
 * Keeps an open tab on the newest hosted deploy. A tab keeps running the code it first loaded, so after a deploy it
 * checks version.json; if a newer build is out it reloads at a safe moment: right away when the page has just opened,
 * otherwise on the next move to another page, never in the middle of a screen. Demo data and guide progress live in
 * browser storage, so nothing is lost. Does nothing in local development.
 */
export function VersionWatch() {
  const pathname = usePathname();
  const newer = useRef<string | null>(null);
  const first = useRef(true);

  useEffect(() => {
    if (!BUILD) return;
    const opened = Date.now();
    const check = async () => {
      try {
        const res = await fetch(`${basePath()}/version.json?t=${Date.now()}`, { cache: "no-store" });
        if (!res.ok) return;
        const { build } = (await res.json()) as { build?: string };
        if (!build || build === BUILD) return;
        newer.current = build;
        // Just opened: nothing is in progress yet, so switch now.
        if (Date.now() - opened < 4000) reloadInto(build);
      } catch {}
    };
    void check();
    const onVisible = () => document.visibilityState === "visible" && void check();
    document.addEventListener("visibilitychange", onVisible);
    const timer = window.setInterval(check, 120_000);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.clearInterval(timer);
    };
  }, []);

  // A newer build was found mid-demo: switch to it when the presenter moves to the next page.
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (newer.current) reloadInto(newer.current);
  }, [pathname]);

  return null;
}
