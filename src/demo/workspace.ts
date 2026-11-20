"use client";

import { useMemo } from "react";

import agentRunsJson from "@/data/agent-runs.json";
import corpusJson from "@/data/corpus.json";
import referenceJson from "@/data/reference.json";
import { POLICY_VERSIONS, type PolicyDecision } from "@/engine/policy";
import type { Snapshot } from "@/engine/coverage";
import { AGENTS, policyWithAgents, validateRun, type AgentResult, type CaseRuns } from "@/si/agents";

import { corpusCases, goldenCases, type CorpusCase, type ReviewCase } from "./cases";
import { GEN_LABEL, generatedGroups } from "./population";
import { useDemo } from "./store";
import type { CaseEvent, ClearBatch, DemoData } from "./types";

export const POLICY = POLICY_VERSIONS[0]!;
export const RULES_VERSION = "demo-part330-2026.11.19.1";

/* ------------------------------------------------ agent runs ------------------------------------------------ */
type RunStore = { model: string; endpoint: string; hardware: string; generatedAt: string; cases: CaseRuns[] };
export const agentRuns = agentRunsJson as unknown as RunStore;
const runsById = new Map(agentRuns.cases.map((c) => [c.caseId, c.runs]));

export type AgentReview = {
  results: AgentResult[];
  validatorFailures: number;
  dropped: number;
  kept: number;
  disagreements: string[];
  abstentions: string[];
  strayFigures: string[];
  startedAt: string;
  model: string;
  latencyMs: number;
  tokens: number;
  /** True when any persisted run was made against a different packet than the one on screen. */
  stale: boolean;
};

/* ------------------------------------------------ evidence cases ------------------------------------------------ */
const baseEvidence: ReviewCase[] = [
  ...goldenCases(referenceJson as unknown as Snapshot & { hash: string }),
  ...corpusCases(corpusJson as unknown as CorpusCase[]),
];

function reviewAgents(c: ReviewCase): AgentReview | null {
  const runs = runsById.get(c.id);
  if (!runs?.length) return null;
  const results: AgentResult[] = [];
  for (const r of runs) results.push(validateRun(r, c, r.agent === "router" ? policyWithAgents(c, results) : c.policy));
  return {
    results,
    validatorFailures: results.reduce((n, r) => n + r.checks.filter((x) => !x.ok).length, 0),
    dropped: results.reduce((n, r) => n + r.dropped.length, 0),
    kept: results.reduce((n, r) => n + r.kept.length, 0),
    disagreements: results.flatMap((r) => r.flags.disagreements),
    abstentions: results.flatMap((r) => r.flags.abstentions),
    strayFigures: results.flatMap((r) => r.flags.strayFigures),
    startedAt: runs[0]!.startedAt,
    model: runs[0]!.model,
    latencyMs: runs.reduce((n, r) => n + r.latencyMs, 0),
    tokens: runs.reduce((n, r) => n + r.promptTokens + r.completionTokens, 0),
    stale: runs.some((r) => r.packetHash !== c.hash),
  };
}

/** Source-file control counts for the evidence-bearing populations. */
export const evidenceControls = {
  accounts: baseEvidence.reduce((n, c) => n + c.accounts.length, 0),
  customers: baseEvidence.reduce((n, c) => n + c.customers.length, 0),
  joinRows: baseEvidence.reduce((n, c) => n + c.links.filter((l) => (l.source_file || "G") === "G").length, 0),
  passRows: baseEvidence.reduce((n, c) => n + c.links.filter((l) => l.source_file === "I").length, 0),
};

const agentByCase = new Map(baseEvidence.map((c) => [c.id, reviewAgents(c)]));

/** Policy with agent signals folded in (replay mode) or deterministic checks only (off mode). */
function policyFor(c: ReviewCase, mode: DemoData["runMode"]): PolicyDecision {
  const a = mode === "replay" ? agentByCase.get(c.id) : null;
  return a ? policyWithAgents(c, a.results) : c.policy;
}

export function agentReviewFor(id: string): AgentReview | null {
  return agentByCase.get(id) ?? null;
}

/* ------------------------------------------------ queue rows ------------------------------------------------ */
export type QueueRow = {
  id: string;
  source: "Golden fixture" | "Evidence corpus" | "Generated";
  kind: string;
  category: string;
  subject: string;
  accountCount: number;
  balance: number;
  insured: number | null;
  primaryInsured: number;
  difference: number | null;
  confirmation: "Confirmed" | "Not confirmed" | "Pending";
  exceptionType: string;
  tier: "High" | "Elevated" | "Routine";
  destination: string;
  reason: string;
  status: string;
  assignee: string;
  agents: string;
};

const SPECIALISTS = ["Dana Whitfield", "Theo Brandt", "Imani Okafor", "Lucas Ferreira"];
function assigneeFor(id: string, destination: string, evidence: boolean) {
  if (destination === "Supervisor") return "Marcus Oyelaran";
  if (destination === "Counsel") return "Legal Division";
  if (destination === "Sample and clear") return "Batch (policy)";
  if (evidence) return "Dana Whitfield";
  const n = Number(id.replace(/\D/g, ""));
  return SPECIALISTS[n % SPECIALISTS.length]!;
}

type BaseRow = Omit<QueueRow, "status"> & { evidence: boolean };

function evidenceRows(mode: DemoData["runMode"]): BaseRow[] {
  return baseEvidence.map((c) => {
    const p = policyFor(c, mode);
    const a = agentByCase.get(c.id);
    return {
      id: c.id,
      source: c.source === "golden" ? "Golden fixture" : "Evidence corpus",
      kind: c.kind,
      category: c.category,
      subject: c.subject,
      accountCount: c.accounts.length,
      balance: c.balance,
      insured: c.pending ? null : c.insured,
      primaryInsured: c.primary.insured,
      difference: c.primary.variance,
      confirmation: c.confirmation,
      exceptionType: c.exceptionType,
      tier: p.tier,
      destination: p.destination,
      reason: p.triggers[0]?.label ?? "",
      assignee: assigneeFor(c.id, p.destination, true),
      agents: mode === "off" ? "Off" : a ? `${a.results.length} agents · ${a.dropped} dropped` : "Not run",
      evidence: true,
    };
  });
}

let generatedRowsCache: BaseRow[] | null = null;
function generatedRows(): BaseRow[] {
  if (generatedRowsCache) return generatedRowsCache;
  generatedRowsCache = generatedGroups().map((g) => {
    const label = GEN_LABEL[g.gen];
    const insured = g.buckets.reduce((n, b) => n + b.insured, 0);
    return {
      id: g.id,
      source: "Generated" as const,
      kind: label.kind,
      category: label.category,
      subject: g.accounts[0]!.title,
      accountCount: g.accounts.length,
      balance: g.balance,
      insured: g.pending ? null : insured,
      primaryInsured: g.primary.insured,
      difference: g.primary.variance,
      confirmation: g.pending ? "Pending" : g.primary.variance ? "Not confirmed" : "Confirmed",
      exceptionType: g.exceptionType,
      tier: g.policy.tier,
      destination: g.policy.destination,
      reason: g.policy.triggers[0]?.label ?? "",
      assignee: assigneeFor(g.id, g.policy.destination, false),
      agents: "Data checks only",
      evidence: false,
    };
  });
  return generatedRowsCache;
}

/* ------------------------------------------------ status ------------------------------------------------ */
const STATUS_AFTER: Partial<Record<CaseEvent["action"], string>> = {
  Accepted: "Accepted",
  "Submitted for sign-off": "Awaiting sign-off",
  "Signed off": "Accepted",
  "Returned to specialist": "Open",
  "Evidence requested": "Evidence requested",
  Escalated: "Escalated",
  Reopened: "Open",
  "Sampled and cleared": "Cleared",
};

export function statusFrom(
  id: string,
  destination: string,
  events: CaseEvent[] | undefined,
  batches: ClearBatch[],
): string {
  const decisive = (events ?? []).filter((e) => STATUS_AFTER[e.action]);
  if (decisive.length) return STATUS_AFTER[decisive.at(-1)!.action]!;
  if (destination === "Sample and clear") {
    if (batches.some((b) => b.scope === "all-ready" || b.scope.includes(id))) return "Cleared";
    return "Ready to clear";
  }
  return "Open";
}

export function useQueueRows(): QueueRow[] {
  const events = useDemo((s) => s.data.events);
  const batches = useDemo((s) => s.data.batches);
  const mode = useDemo((s) => s.data.runMode);
  return useMemo(() => {
    const base = [...evidenceRows(mode), ...generatedRows()];
    return base.map(({ evidence: _evidence, ...r }) => ({
      ...r,
      status: statusFrom(r.id, r.destination, events[r.id], batches),
    }));
  }, [events, batches, mode]);
}

/* ------------------------------------------------ case detail ------------------------------------------------ */
const evidenceById = new Map(baseEvidence.map((c) => [c.id, c]));

export function getCase(id: string): ReviewCase | null {
  const c = evidenceById.get(id);
  if (c) return c;
  const g = generatedGroups().find((x) => x.id === id);
  if (!g) return null;
  const label = GEN_LABEL[g.gen];
  const insured = g.buckets.reduce((n, b) => n + b.insured, 0);
  return {
    id: g.id,
    source: "generated",
    kind: label.kind,
    category: label.category,
    subject: g.accounts[0]!.title,
    rule: label.rule,
    reason: "Generated population. Routed by data checks and the policy; no evidence documents in this group.",
    action: g.pending ? "Hold pending until the ownership records are complete." : "Verify the owner and closing balance.",
    balance: g.balance,
    buckets: g.buckets,
    pending: g.pending,
    insured,
    uninsured: g.buckets.reduce((n, b) => n + b.uninsured, 0),
    primary: g.primary,
    confirmation: g.pending ? "Pending" : g.primary.variance ? "Not confirmed" : "Confirmed",
    accounts: g.accounts,
    customers: g.customers,
    links: g.links,
    documents: {},
    citations: [],
    checks: [...g.checks, `${g.accounts.length} deposit row(s) • closing total ${(g.balance / 100).toLocaleString("en-US", { style: "currency", currency: "USD" })}.`],
    exceptionType: g.exceptionType,
    legalQuestion: false,
    ownerCodeGap: Boolean(g.policyInput.ownerCodeGap),
    aliasProposed: Boolean(g.policyInput.aliasProposed),
    nearName: Boolean(g.policyInput.nearName),
    policy: g.policy,
    hash: `gen-${g.id}`,
    rulesVersion: RULES_VERSION,
  };
}

export function useCaseView(id: string) {
  const mode = useDemo((s) => s.data.runMode);
  const allEvents = useDemo((s) => s.data.events);
  const batches = useDemo((s) => s.data.batches);
  return useMemo(() => {
    const c = getCase(id);
    if (!c) return null;
    const policy = c.source === "generated" ? c.policy : policyFor(c, mode);
    const events = allEvents[id] ?? [];
    const status = statusFrom(id, policy.destination, events, batches);
    const agents = mode === "replay" ? agentByCase.get(id) ?? null : null;
    return { c, policy, events, status, agents, mode };
  }, [id, mode, allEvents, batches]);
}

/** High-tier or supervisor-routed acceptances need a second person. */
export function needsSignOff(policy: PolicyDecision) {
  return policy.destination === "Supervisor" || policy.destination === "Counsel" || policy.tier === "High";
}

export { AGENTS };
