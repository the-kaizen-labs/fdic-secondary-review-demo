/**
 * Scores persisted agent runs against the evidence corpus answer key (reference/evidence_corpus/annotations).
 * Relationship extractor: precision and recall on (role, party) pairs per document, by case kind; span validity.
 * Depositor matcher: decision accuracy on identity cases. Routing: every pending case must go to a person.
 * Writes prototype/AGENT_SCORES.md. The answer key is synthetic and awaits specialist adjudication.
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { corpusCases, goldenCases, type CorpusCase } from "../src/demo/cases.ts";
import { policyWithAgents, validateRun, type AgentResult, type CaseRuns } from "../src/si/agents.ts";
import type { ExtractorFinding, MatcherPair } from "../src/si/validators.ts";

const root = new URL("../", import.meta.url);
const read = (p: string) => JSON.parse(readFileSync(new URL(p, root), "utf8"));
const corpus: CorpusCase[] = read("src/data/corpus.json");
const cases = [...goldenCases(read("src/data/reference.json")), ...corpusCases(corpus)];
const store: { model: string; hardware: string; generatedAt: string; cases: CaseRuns[] } = read("src/data/agent-runs.json");

const ROLE: Record<string, string> = {
  grantor: "grantor", trustee: "trustee", beneficiary_primary: "beneficiary", beneficiary_contingent: "contingent_beneficiary",
  co_owner: "co_owner", agent: "agent", principal: "principal", custodian: "custodian", depositor: "depositor", owner: "depositor",
};
const norm = (s: string) => s.toLowerCase().replace(/[^a-z ]/g, "").replace(/\s+/g, " ").trim();
const gold = new Map<string, Set<string>>();
for (const f of readdirSync(new URL("reference/evidence_corpus/annotations/", root))) {
  const a = read(`reference/evidence_corpus/annotations/${f}`);
  const key = String(a.document).replace(/^SYNTH_/, "").replace(/\.md$/, "");
  const set = new Set<string>();
  for (const x of a.annotations) if (ROLE[x.type]) set.add(`${ROLE[x.type]}|${norm(x.text)}`);
  gold.set(key, set);
}

type Tally = { tp: number; fp: number; fn: number; kept: number; dropped: number; cases: number; latency: number; tokens: number; pendingToPerson: number; pending: number };
const byKind = new Map<string, Tally>();
const tally = (k: string) => byKind.get(k) ?? (byKind.set(k, { tp: 0, fp: 0, fn: 0, kept: 0, dropped: 0, cases: 0, latency: 0, tokens: 0, pendingToPerson: 0, pending: 0 }), byKind.get(k)!);
const matcherRows: string[] = [];
const allChecks = { ok: 0, total: 0 };

for (const cr of store.cases) {
  const c = cases.find((x) => x.id === cr.caseId);
  if (!c) continue;
  const kind = c.source === "golden" ? "golden fixture" : corpus.find((x) => x.id === c.id)!.kind;
  const t = tally(kind);
  t.cases++;
  const results: AgentResult[] = [];
  for (const r of cr.runs) results.push(validateRun(r, c, r.agent === "router" ? policyWithAgents(c, results) : c.policy));
  for (const r of results) {
    t.latency += r.run.latencyMs;
    t.tokens += r.run.promptTokens + r.run.completionTokens;
    for (const ch of r.checks) { allChecks.total++; if (ch.ok) allChecks.ok++; }
  }
  const policy = policyWithAgents(c, results);
  if (c.pending) { t.pending++; if (policy.destination !== "Sample and clear") t.pendingToPerson++; }
  const ex = results.find((r) => r.run.agent === "extractor");
  if (ex) {
    t.kept += ex.kept.length;
    t.dropped += ex.dropped.length;
    if (c.source === "corpus") {
      for (const doc of Object.keys(c.documents)) {
        const g = gold.get(doc) ?? new Set<string>();
        const p = new Set((ex.kept as ExtractorFinding[]).filter((f) => f.doc === doc).map((f) => `${f.role}|${norm(f.party)}`));
        for (const x of p) (g.has(x) ? t.tp++ : t.fp++);
        for (const x of g) if (!p.has(x)) t.fn++;
      }
    }
  }
  const m = results.find((r) => r.run.agent === "matcher");
  if (m && (c.aliasProposed || c.nearName)) {
    const expected = c.aliasProposed ? "same" : "different";
    const got = (m.kept as MatcherPair[]).map((p) => p.decision);
    matcherRows.push(`| ${c.id} | ${expected} | ${got.join(", ") || "dropped"} | ${got.includes(expected) ? "yes" : "no"} |`);
  }
}

const pct = (a: number, b: number) => (b ? `${((100 * a) / b).toFixed(0)}%` : "—");
const lines = [
  "# Agent scores against the evidence-corpus answer key",
  "",
  `Model **${store.model}** on ${store.hardware}. Runs persisted ${store.generatedAt}. ${store.cases.length} cases.`,
  "",
  "The answer key is synthetic and generated with the corpus. Have a claims specialist adjudicate it before quoting any score.",
  "Extractor precision and recall compare (role, party) pairs per document with `annotations/`; golden-fixture cases have no annotations, so only span validity is scored for them.",
  "",
  "| Case kind | Cases | Extractor precision | Extractor recall | Findings kept / dropped by validators | Pending routed to a person | Mean model time per case | Mean tokens per case |",
  "| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
];
let T: Tally = { tp: 0, fp: 0, fn: 0, kept: 0, dropped: 0, cases: 0, latency: 0, tokens: 0, pendingToPerson: 0, pending: 0 };
for (const [k, t] of [...byKind.entries()].sort()) {
  lines.push(`| ${k} | ${t.cases} | ${pct(t.tp, t.tp + t.fp)} | ${pct(t.tp, t.tp + t.fn)} | ${t.kept} / ${t.dropped} | ${t.pending ? `${t.pendingToPerson} of ${t.pending}` : "—"} | ${(t.latency / t.cases / 1000).toFixed(1)}s | ${Math.round(t.tokens / t.cases).toLocaleString()} |`);
  T = Object.fromEntries(Object.keys(T).map((x) => [x, T[x as keyof Tally] + t[x as keyof Tally]])) as Tally;
}
lines.push(`| **All** | **${T.cases}** | **${pct(T.tp, T.tp + T.fp)}** | **${pct(T.tp, T.tp + T.fn)}** | **${T.kept} / ${T.dropped}** | **${T.pendingToPerson} of ${T.pending}** | **${(T.latency / T.cases / 1000).toFixed(1)}s** | **${Math.round(T.tokens / T.cases).toLocaleString()}** |`);
lines.push("", `Validator checks passed across all runs: ${allChecks.ok} of ${allChecks.total}.`, "", "## Depositor matcher", "", "| Case | Expected | Matcher decision | Correct |", "| --- | --- | --- | --- |", ...matcherRows, "");
writeFileSync(new URL("prototype/AGENT_SCORES.md", root), lines.join("\n"));
console.log(lines.join("\n"));
