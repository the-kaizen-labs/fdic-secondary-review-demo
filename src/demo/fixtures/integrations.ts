import type { Integration } from "../types";

export const integrations: Integration[] = [
  {
    id: "primary-pass",
    name: "Primary determination pass",
    owner: "FDIC DRR (determination system)",
    purpose: "Supplies the proposed category and insured amount for every owner group",
    status: "mocked",
    note: "Primary proposals are synthetic, with discrepancies seeded for the exercise. They do not describe any FDIC system.",
  },
  {
    id: "closing-extract",
    name: "IDI closing extract (proposed Part 360 Appendices C, F, G, I)",
    owner: "Failed institution / FDIC",
    purpose: "Deposit, customer, join and pass-through records with control counts",
    status: "mocked",
    note: "Harbor Vale Bank is a fictional larger covered institution. A 50,000-account synthetic sample; field names follow NPR RIN 3064-AG35, a proposal.",
  },
  {
    id: "evidence-intake",
    name: "Claimant evidence intake",
    owner: "Depositors, agents and fiduciaries",
    purpose: "7200-series declarations, trust agreements, signature cards, escrow ledgers",
    status: "mocked",
    note: "65 synthetic documents in 28 cases, already transcribed. Evidence requests are recorded locally and not sent.",
  },
  {
    id: "open-weight-model",
    name: "Open-weight model (gpt-oss-20b via Ollama)",
    owner: "Agency-hosted inside the deployment boundary",
    purpose: "Categorizer, depositor matcher, relationship extractor, secondary reviewer and router agents",
    status: "canned",
    note: "Agents ran live on a laptop GPU over loopback; every run was persisted in full and is replayed here. Validators re-run in the browser.",
  },
  {
    id: "payout",
    name: "Payout and provisional holds",
    owner: "FDIC DRR",
    purpose: "Downstream of secondary review",
    status: "mocked",
    note: "Not connected. The workbench never authorizes payment or sets holds.",
  },
];
