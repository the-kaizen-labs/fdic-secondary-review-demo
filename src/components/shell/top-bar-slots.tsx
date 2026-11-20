"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

/** Named mount points in the top bar. Add a name here and render a `TopBarSlot` for it to open another one. */
export type TopBarSlotName = "autosave";

type Elements = Partial<Record<TopBarSlotName, HTMLElement>>;

const SlotsContext = createContext<{
  elements: Elements;
  mount: (name: TopBarSlotName, element: HTMLElement | null) => void;
} | null>(null);

export function TopBarSlotsProvider({ children }: { children: ReactNode }) {
  const [elements, setElements] = useState<Elements>({});
  const mount = useCallback((name: TopBarSlotName, element: HTMLElement | null) => {
    setElements((current) => {
      if ((current[name] ?? null) === element) return current;
      const next = { ...current };
      if (element) next[name] = element;
      else delete next[name];
      return next;
    });
  }, []);
  const value = useMemo(() => ({ elements, mount }), [elements, mount]);
  return <SlotsContext.Provider value={value}>{children}</SlotsContext.Provider>;
}

/** The mount point itself; the top bar renders one per name. Collapses when nothing is portaled in. */
export function TopBarSlot({ name }: { name: TopBarSlotName }) {
  const mount = useContext(SlotsContext)?.mount;
  const ref = useCallback((element: HTMLDivElement | null) => mount?.(name, element), [mount, name]);
  return <div ref={ref} data-slot={`top-bar-${name}`} className="flex shrink-0 items-center gap-2 empty:hidden" />;
}

/** Renders `children` inside a top bar slot, from any page under the shell. Renders nothing until the slot mounts. */
export function InTopBarSlot({ name, children }: { name: TopBarSlotName; children: ReactNode }) {
  const element = useContext(SlotsContext)?.elements[name];
  return element ? createPortal(children, element) : null;
}
