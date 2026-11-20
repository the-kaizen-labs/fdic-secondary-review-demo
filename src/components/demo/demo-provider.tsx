"use client";

import { useEffect, useState, type ReactNode } from "react";

import { personas } from "@/demo/fixtures";
import { scenes } from "@/demo/fixtures/scenes";
import { useDemo } from "@/demo/store";

/**
 * Loads saved demo state before any screen paints, so server and browser render the same data. URL switches
 * make recordings repeatable: `?reset=1` restores the seed, `?scene=<name>` applies a scene from `fixtures/scenes.ts`, and
 * `?as=<persona id>` picks who the demo is viewed as.
 */
export function DemoProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    void Promise.resolve(useDemo.persist.rehydrate()).then(() => {
      const params = new URLSearchParams(window.location.search);
      if (params.get("reset") === "1") useDemo.getState().reset();
      const scene = scenes[params.get("scene") ?? ""];
      if (scene) useDemo.getState().update(scene);
      const as = params.get("as");
      if (as && personas.some((persona) => persona.id === as)) useDemo.getState().setPersona(as);
      setReady(true);
    });
  }, []);
  return ready ? children : null;
}
