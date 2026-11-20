import type { DemoData } from "../types";
import { records } from "./records";
// build-prototype:seed-imports

export { integrations } from "./integrations";
export { personas } from "./personas";

/** The state every browser starts from, and returns to on Reset demo. */
export const seed: DemoData = {
  records,
  // build-prototype:seed-keys
  audit: [
    {
      id: "evt-1",
      at: "2026-11-10T09:30:00Z",
      actor: "Priya Natarajan",
      action: "Approved",
      target: "Sample request 1002",
    },
  ],
};
