"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { demo } from "./config";
import { personas, seed } from "./fixtures";
import type { AuditEvent, DemoData, Persona } from "./types";

type DemoState = {
  data: DemoData;
  personaId: string;
  /** Change demo data. Return a new object; the previous state is not mutated. */
  update: (change: (data: DemoData) => DemoData) => void;
  /** Append an audit event attributed to the current persona. */
  log: (event: Omit<AuditEvent, "id" | "at" | "actor">) => void;
  setPersona: (id: string) => void;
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
