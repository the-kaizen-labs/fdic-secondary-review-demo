import type { DemoData } from "../types";

export { integrations } from "./integrations";
export { personas } from "./personas";

/** The state every browser starts from, and returns to on Reset demo. */
export const seed: DemoData = {
  events: {},
  batches: [],
  runMode: "replay",
  audit: [
    {
      id: "evt-load",
      at: "2026-11-20T08:05:00Z",
      actor: "System",
      action: "Loaded closing snapshot",
      target: "Harbor Vale Bank (fictional) · 2026-11-13",
      detail: "50,000 deposit rows reconciled to control totals. Policy demo-policy-2026.11.20; rules demo-part330-2026.11.19.1.",
    },
    {
      id: "evt-agents",
      at: "2026-11-20T08:20:00Z",
      actor: "System",
      action: "Ran secondary-review agents",
      target: "36 evidence-bearing cases",
      detail: "gpt-oss-20b on loopback. Runs persisted for replay and audit.",
    },
    {
      id: "evt-policy",
      at: "2026-11-20T08:00:00Z",
      actor: "Marcus Oyelaran",
      action: "Published routing policy",
      target: "demo-policy-2026.11.20",
      detail: "Supervisor sign-off for differences of $50,000 or more; specialist review above $250,000.",
    },
  ],
};
