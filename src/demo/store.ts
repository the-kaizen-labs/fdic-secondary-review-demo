"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { demo } from "./config";
import { personas, seed } from "./fixtures";
import type { AuditEvent, CaseEvent, DemoData, Persona } from "./types";

type DemoState = {
  data: DemoData;
  personaId: string;
  /** Change demo data. Return a new object; the previous state is not mutated. */
  update: (change: (data: DemoData) => DemoData) => void;
  /** Append an audit event attributed to the current persona. */
  log: (event: Omit<AuditEvent, "id" | "at" | "actor">) => void;
  setPersona: (id: string) => void;
  /** Append a reviewer action to a case, with compare-and-set on the case's revision. */
  record: (caseId: string, revision: number, event: Omit<CaseEvent, "id" | "at" | "actor" | "personaId">) => string | null;
  reset: () => void;
};

export function newId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 8)}`;
}

function initial(): Pick<DemoState, "data" | "personaId"> {
  return { data: structuredClone(seed), personaId: personas[0]!.id };
}

/**
 * Selectors must return something already in the store (`state.data.records`), never a new array or object
 * (`state.data.records.filter(...)`): a fresh value on every read loops React forever. Select, then derive with
 * useMemo.
 *
 * All prototype state lives here and persists to this browser's localStorage, so a flow survives a reload during a
 * demo. Changing `demo.seedVersion` discards saved state everywhere.
 */
export const useDemo = create<DemoState>()(
  persist(
    (set, get) => ({
      ...initial(),
      update: (change) => set({ data: change(get().data) }),
      log: (event) => {
        const actor = currentPersona(get().personaId).name;
        set({
          data: {
            ...get().data,
            audit: [{ id: newId("evt"), at: new Date().toISOString(), actor, ...event }, ...get().data.audit],
          },
        });
      },
      setPersona: (personaId) => set({ personaId }),
      record: (caseId, revision, event) => {
        const data = get().data;
        const current = data.events[caseId] ?? [];
        // Compare-and-set against both this tab's state and what another tab may have saved since.
        let saved = current.length;
        try {
          const raw = JSON.parse(localStorage.getItem("fdic-secondary-review") ?? "null");
          saved = raw?.state?.data?.events?.[caseId]?.length ?? 0;
        } catch {
          /* storage unavailable: fall back to this tab's state */
        }
        if (current.length !== revision || saved !== revision)
          return "This case changed since you opened it (another session recorded an action). Reload to review the latest packet.";
        const persona = currentPersona(get().personaId);
        const full: CaseEvent = { id: newId("act"), at: new Date().toISOString(), actor: persona.name, personaId: persona.id, ...event };
        set({ data: { ...data, events: { ...data.events, [caseId]: [...current, full] } } });
        get().log({ action: event.action, target: caseId, detail: event.note });
        return null;
      },
      reset: () => set(initial()),
    }),
    {
      name: "fdic-secondary-review",
      version: demo.seedVersion,
      storage: createJSONStorage(() => localStorage),
      migrate: () => initial() as DemoState,
      skipHydration: true,
    },
  ),
);

export function currentPersona(personaId: string): Persona {
  return personas.find((persona) => persona.id === personaId) ?? personas[0]!;
}

export function usePersona(): Persona {
  return currentPersona(useDemo((state) => state.personaId));
}
