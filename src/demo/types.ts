/** A seeded user the presenter can switch to. `home` is where switching to them lands. */
export type Persona = {
  id: string;
  name: string;
  title: string;
  email: string;
  office?: string;
  home: string;
};

/**
 * A system the prototype shows or talks about. Every outside system is `mocked` unless it is really called;
 * `canned` marks AI output replayed from a recording.
 */
export type Integration = {
  id: string;
  name: string;
  owner: string;
  purpose: string;
  status: "mocked" | "canned" | "live";
  note?: string;
};

export type AuditEvent = {
  id: string;
  at: string;
  actor: string;
  action: string;
  target?: string;
  detail?: string;
};

export type CaseAction =
  | "Accepted"
  | "Submitted for sign-off"
  | "Signed off"
  | "Returned to specialist"
  | "Evidence requested"
  | "Escalated"
  | "Reopened"
  | "Sampled and cleared"
  | "Agent finding accepted"
  | "Agent finding rejected";

/** One reviewer action on a case, with what it was decided against. */
export type CaseEvent = {
  id: string;
  at: string;
  actor: string;
  personaId: string;
  action: CaseAction;
  note: string;
  packetHash: string;
  policyVersion: string;
  rulesVersion: string;
  runRef?: string;
  evidenceItem?: string;
};

export type ClearBatch = {
  id: string;
  at: string;
  actor: string;
  rationale: string;
  policyVersion: string;
  /** Explicit case ids, or "all-ready" for every group the policy routed to sample and clear. */
  scope: string[] | "all-ready";
  count: number;
};

export type DemoData = {
  events: Record<string, CaseEvent[]>;
  batches: ClearBatch[];
  runMode: "replay" | "off";
  audit: AuditEvent[];
};
