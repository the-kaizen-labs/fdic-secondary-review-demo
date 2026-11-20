/**
 * Runs the five agents live against an OpenAI-compatible endpoint (Ollama or vLLM serving an open-weight model)
 * and persists every run in full to src/data/agent-runs.json, which the app replays.
 *
 *   MODEL_BASE_URL=http://127.0.0.1:11434/v1 MODEL_NAME=gpt-oss:20b node scripts/run-agents.ts [CASE_ID ...]
 *
 * Resumable: cases already in the output file are skipped unless named explicitly.
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { goldenCases, corpusCases, type ReviewCase } from "../src/demo/cases.ts";
import { AGENTS, PROMPTS, policyWithAgents, userMessage, validateRun, type AgentResult, type AgentRun, type CaseRuns } from "../src/si/agents.ts";

const root = new URL("../", import.meta.url);
const BASE = process.env.MODEL_BASE_URL ?? "http://127.0.0.1:11434/v1";
const MODEL = process.env.MODEL_NAME ?? "gpt-oss:20b";
const OUT = new URL("src/data/agent-runs.json", root);
const sha = (s: string) => createHash("sha256").update(s).digest("hex");

const reference = JSON.parse(readFileSync(new URL("src/data/reference.json", root), "utf8"));
const corpus = JSON.parse(readFileSync(new URL("src/data/corpus.json", root), "utf8"));
const cases: ReviewCase[] = [...goldenCases(reference), ...corpusCases(corpus)];

type Store = { model: string; endpoint: string; hardware: string; generatedAt: string; cases: CaseRuns[] };
const store: Store = existsSync(OUT)
  ? JSON.parse(readFileSync(OUT, "utf8"))
  : { model: MODEL, endpoint: "loopback", hardware: "", generatedAt: "", cases: [] };
store.hardware = process.env.HARDWARE ?? store.hardware ?? "";

const only = process.argv.slice(2);
const todo = cases.filter((c) => (only.length ? only.includes(c.id) : !store.cases.some((x) => x.caseId === c.id)));

async function call(system: string, user: string): Promise<Omit<AgentRun, "agent" | "promptVersion" | "packetHash">> {
  const startedAt = new Date().toISOString();
  const t0 = performance.now();
  try {
    const res = await fetch(`${BASE}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: MODEL,
        temperature: 0,
        max_tokens: 4096,
        reasoning_effort: "low",
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      }),
      signal: AbortSignal.timeout(Number(process.env.CALL_TIMEOUT_MS ?? 120_000)),
    });
    const body = await res.json();
    if (!res.ok) throw new Error(body?.error?.message ?? `HTTP ${res.status}`);
    return {
      model: body.model ?? MODEL,
      startedAt,
      latencyMs: Math.round(performance.now() - t0),
      promptTokens: body.usage?.prompt_tokens ?? 0,
      completionTokens: body.usage?.completion_tokens ?? 0,
      raw: body.choices?.[0]?.message?.content ?? "",
      ...(body.choices?.[0]?.finish_reason === "length" ? { error: "Output cut off at the token limit" } : {}),
    };
  } catch (e) {
    return { model: MODEL, startedAt, latencyMs: Math.round(performance.now() - t0), promptTokens: 0, completionTokens: 0, raw: "", error: (e as Error).message };
  }
}

for (const c of todo) {
  const runs: AgentRun[] = [];
  const results: AgentResult[] = [];
  for (const agent of AGENTS) {
    const policy = policyWithAgents(c, results);
    const user = userMessage(agent.id, c, policy);
    if (user === null) continue;
    const result = await call(PROMPTS[agent.id], user);
    const run: AgentRun = { agent: agent.id, promptVersion: sha(PROMPTS[agent.id]).slice(0, 12), packetHash: c.hash, ...result };
    runs.push(run);
    const v = validateRun(run, c, policy);
    results.push(v);
    const bad = v.checks.filter((x) => !x.ok).map((x) => x.name);
    console.log(
      `${c.id} ${agent.id.padEnd(11)} ${String(run.latencyMs).padStart(6)}ms  in ${run.promptTokens} out ${run.completionTokens}  kept ${v.kept.length} dropped ${v.dropped.length}${bad.length ? `  FAILED: ${bad.join(", ")}` : ""}${run.error ? `  ERROR ${run.error}` : ""}`,
    );
  }
  store.cases = [...store.cases.filter((x) => x.caseId !== c.id), { caseId: c.id, runs }];
  store.model = MODEL;
  store.generatedAt = new Date().toISOString();
  writeFileSync(OUT, JSON.stringify(store, null, 1));
}
console.log(`done: ${todo.length} case(s); ${store.cases.length} in ${OUT.pathname}`);
