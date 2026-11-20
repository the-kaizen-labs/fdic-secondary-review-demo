/**
 * Versioned risk-threshold routing policy. Routing only: coverage arithmetic never lives here.
 * Values are illustrative and meant to be set with FDIC. Self-contained (no imports).
 */

export type Destination = "Sample and clear" | "Specialist" | "Supervisor" | "Counsel";
export type PolicyInput = {
  balance: number;
  pending: boolean;
  variance: number | null;
  kind: string;
  legalQuestion?: boolean;
  agentDisagrees?: boolean;
  validatorFailures?: number;
  abstained?: boolean;
  nearName?: boolean;
  aliasProposed?: boolean;
  ownerCodeGap?: boolean;
  sampled?: boolean;
};
export type Trigger = { code: string; label: string; destination: Destination };
export type PolicyDecision = { tier: "High" | "Elevated" | "Routine"; destination: Destination; triggers: Trigger[] };

export type PolicyVersion = {
  id: string;
  effective: string;
  changedBy: string;
  note: string;
  thresholds: {
    supervisorVariance: number;
    supervisorPending: number;
    elevatedBalance: number;
    sampleRate: number;
  };
};

export const POLICY_VERSIONS: PolicyVersion[] = [
  {
    id: "demo-policy-2026.11.20",
    effective: "2026-11-20T08:00:00Z",
    changedBy: "Marcus Oyelaran",
    note: "Route any confirmed group above $250,000 to a specialist; supervisor sign-off for variances of $50,000 or more.",
    thresholds: { supervisorVariance: 5_000_000, supervisorPending: 100_000_000, elevatedBalance: 25_000_000, sampleRate: 0.05 },
  },
  {
    id: "demo-policy-2026.11.14",
    effective: "2026-11-14T08:00:00Z",
    changedBy: "Marcus Oyelaran",
    note: "Initial closing-weekend thresholds. Supervisor sign-off for variances of $100,000 or more.",
    thresholds: { supervisorVariance: 10_000_000, supervisorPending: 100_000_000, elevatedBalance: 50_000_000, sampleRate: 0.02 },
  },
];

const RANK: Record<Destination, number> = { "Sample and clear": 0, Specialist: 1, Supervisor: 2, Counsel: 3 };

export function route(input: PolicyInput, version: PolicyVersion = POLICY_VERSIONS[0]!): PolicyDecision {
  const t = version.thresholds;
  const triggers: Trigger[] = [];
  const add = (code: string, label: string, destination: Destination) => triggers.push({ code, label, destination });
  if (input.legalQuestion) add("LEGAL", "Instrument needs legal interpretation", "Counsel");
  if (input.pending)
    add(
      "PENDING",
      "Ownership evidence incomplete; amount held pending",
      input.balance >= t.supervisorPending ? "Supervisor" : "Specialist",
    );
  if (input.variance) {
    const big = Math.abs(input.variance) >= t.supervisorVariance;
    add(
      "PRIMARY",
      big ? "Primary proposal not confirmed; difference at or above supervisor threshold" : "Primary proposal not confirmed",
      big ? "Supervisor" : "Specialist",
    );
  }
  if (input.aliasProposed) add("ALIAS", "Proposed depositor match merges customer keys", "Supervisor");
  if (input.nearName) add("NEARNAME", "Similar names kept as separate depositors", "Specialist");
  if (input.validatorFailures) add("VALIDATOR", "Agent output failed a validator", "Specialist");
  if (input.agentDisagrees) add("DISAGREE", "Agent category disagrees with engine path", "Specialist");
  if (input.abstained) add("ABSTAIN", "Agent abstained", "Specialist");
  if (input.ownerCodeGap) add("JOINGAP", "Appendix G owner or beneficiary row missing", "Specialist");
  if (input.balance > t.elevatedBalance) add("BALANCE", `Group balance above ${dollars(t.elevatedBalance)}`, "Specialist");
  if (input.sampled) add("SAMPLE", `Quality sample (${Math.round(t.sampleRate * 100)}% of routine groups)`, "Specialist");
  const destination = triggers.reduce<Destination>(
    (d, x) => (RANK[x.destination] > RANK[d] ? x.destination : d),
    "Sample and clear",
  );
  const tier = RANK[destination] >= 2 || input.pending || input.variance ? "High" : triggers.length ? "Elevated" : "Routine";
  if (!triggers.length) add("CLEAN", "Confirmed, within thresholds, no exceptions", "Sample and clear");
  return { tier, destination, triggers };
}

function dollars(cents: number) {
  return `$${(cents / 100).toLocaleString("en-US")}`;
}
