"use client";

import { AiTextBlock, Badge, Button, InlineMessage } from "@the-kaizen-labs/taproot/uds";
import { toast } from "@the-kaizen-labs/taproot/uds/toast";
import { Check, X } from "lucide-react";

import { DetailRow, DetailSection } from "@/components/shell/page";
import { useDemo, usePersona } from "@/demo/store";
import { AGENTS, POLICY } from "@/demo/workspace";
import type { AgentResult } from "@/si/agents";
import type { CategorizerProposal, ExtractorFinding, MatcherPair } from "@/si/validators";

import type { CaseViewModel } from "./case-workspace";

type Cite = { doc?: unknown; line?: unknown; quote?: unknown };

function CiteButton({ c, onCite }: { c: Cite; onCite: (doc: string, line: number) => void }) {
  const doc = String(c.doc),
    line = Number(c.line);
  const structured = doc.startsWith("APPENDIX_");
  return (
    <button
      type="button"
      disabled={structured}
      className="text-left text-xs text-on-surface-primary-subtle underline underline-offset-2 enabled:hover:no-underline disabled:no-underline"
      onClick={() => onCite(doc, line)}
    >
      {doc.replace(/_/g, " ")} · line {line}: “{String(c.quote)}”
    </button>
  );
}

function Checks({ r }: { r: AgentResult }) {
  return (
    <div className="space-y-1">
      {r.checks.map((x) => (
        <div key={x.name} className="flex items-start gap-2 text-xs">
          {x.ok ? <Check className="mt-0.5 size-3.5 shrink-0" /> : <X className="mt-0.5 size-3.5 shrink-0" />}
          <span>
            <span className="font-medium">{x.name}.</span> {x.detail}
          </span>
        </div>
      ))}
      {r.dropped.map((d, i) => (
        <div key={i} className="rounded-md border border-stroke-default px-3 py-2 text-xs">
          <span className="font-medium">Dropped: </span>
          {d.reasons.join("; ")}
          <pre className="mt-1 overflow-x-auto whitespace-pre-wrap text-on-surface-primary-subtle">{JSON.stringify(d.item)}</pre>
        </div>
      ))}
    </div>
  );
}

export function AgentsTab({ view, onCite }: { view: CaseViewModel; onCite: (doc: string, line: number) => void }) {
  const { c, agents, mode, events } = view;
  const persona = usePersona();
  const record = useDemo((s) => s.record);

  if (mode === "off")
    return (
      <div className="py-6">
        <InlineMessage variant="subtle">
          SI run mode is Off: deterministic engine and data checks only. Switch the run mode to Replay in the top bar to show
          the persisted agent runs for this case.
        </InlineMessage>
      </div>
    );
  if (!agents)
    return (
      <div className="py-6">
        <InlineMessage variant="subtle">
          Agents were not run on this group. Models run only where documents carry ownership facts, so calls scale with
          exceptions rather than with accounts. This group was routed by the engine, data checks and policy {POLICY.id}.
        </InlineMessage>
      </div>
    );

  const decide = (agentName: string, accepted: boolean) => {
    const err = record(c.id, events.length, {
      action: accepted ? "Agent finding accepted" : "Agent finding rejected",
      note: `${agentName} output ${accepted ? "accepted" : "rejected"} by ${persona.title.toLowerCase()}.`,
      packetHash: c.hash,
      policyVersion: POLICY.id,
      rulesVersion: c.rulesVersion,
      runRef: `Replay of run · ${agents.model} · ${agents.startedAt}`,
    });
    if (err) toast.error(err);
    else toast.success(`${agentName}: ${accepted ? "accepted" : "rejected"}`);
  };
  const canDecide = persona.id !== "auditor";
  const decisionButtons = (name: string) =>
    canDecide ? (
      <div className="flex gap-2">
        <Button size="sm" variant="secondary" onClick={() => decide(name, false)}>
          Reject
        </Button>
        <Button size="sm" variant="secondary" onClick={() => decide(name, true)}>
          Accept
        </Button>
      </div>
    ) : undefined;

  const byAgent = new Map(agents.results.map((r) => [r.run.agent, r]));
  const runLabel = `Replay of run · ${agents.model} · ${new Date(agents.startedAt).toLocaleString()}`;

  return (
    <div className="space-y-8 py-6">
      {agents.stale && (
        <InlineMessage variant="negative">
          These runs were made against a different packet than the one on screen. Treat them as superseded and re-run the
          agents before relying on them.
        </InlineMessage>
      )}
      <InlineMessage variant="neutral">
        <span className="font-medium">{runLabel}.</span> {agents.results.length} agents · {(agents.latencyMs / 1000).toFixed(1)}s
        model time · {agents.tokens.toLocaleString()} tokens · packet {c.hash.slice(0, 16)}…. Model output was persisted when it
        ran live; the validators below re-ran in this browser. The model proposes and explains; the engine calculates; a person
        decides.
      </InlineMessage>

      {AGENTS.map((meta) => {
        const r = byAgent.get(meta.id);
        const status = r ? (r.checks.every((x) => x.ok) ? "Validators passed" : "Validator flags") : "Not run";
        const header = (
          <span className="flex flex-wrap items-center gap-2">
            {meta.name}
            <Badge variant={!r ? "neutral" : r.checks.every((x) => x.ok) ? "success" : "accent4"}>{status}</Badge>
          </span>
        );
        if (!r)
          return (
            <DetailSection key={meta.id} title={header}>
              <DetailRow label="Not run">
                {meta.id === "matcher" ? "No candidate pairs after blocking on surname and name similarity." : "No input for this agent in this case."}
              </DetailRow>
            </DetailSection>
          );
        const foot = (
          <DetailRow label="Run">
            <span className="text-xs text-on-surface-primary-subtle">
              prompt {r.run.promptVersion} · {(r.run.latencyMs / 1000).toFixed(1)}s · {r.run.promptTokens.toLocaleString()} in /{" "}
              {r.run.completionTokens.toLocaleString()} out
            </span>
          </DetailRow>
        );
        if (meta.id === "reviewer" || meta.id === "router") {
          const item = r.kept[0] as { explanation: string; rule_section?: string; citations?: Cite[] } | undefined;
          const cites = (item?.citations ?? []).filter((x) => x.doc && x.line);
          return (
            <section key={meta.id} data-demo={`agent-${meta.id}`} className="space-y-3">
              {item ? (
                <AiTextBlock
                  title={`${meta.name}${item.rule_section ? ` · ${item.rule_section}` : ""}`}
                  content={[{ text: item.explanation, footnotes: cites.map((_, i) => `s${i}`) }]}
                  sources={cites.map((x, i) => ({
                    key: `s${i}`,
                    label: `${String(x.doc)} · line ${String(x.line)}`,
                    fact: "Evidence line",
                    quote: String(x.quote),
                  }))}
                  sourcesLabel="Cited lines"
                  actions={meta.id === "reviewer" ? decisionButtons(meta.name) : undefined}
                />
              ) : (
                <InlineMessage variant="negative">{meta.name} output failed validation and was dropped. The case stays with a person.</InlineMessage>
              )}
              <div className="flex flex-wrap gap-3">
                {cites.map((x, i) => (
                  <CiteButton key={i} c={x} onCite={onCite} />
                ))}
              </div>
              <Checks r={r} />
              <p className="text-xs text-on-surface-primary-subtle">
                prompt {r.run.promptVersion} · {(r.run.latencyMs / 1000).toFixed(1)}s · {r.run.promptTokens.toLocaleString()} in /{" "}
                {r.run.completionTokens.toLocaleString()} out
              </p>
            </section>
          );
        }
        return (
          <div key={meta.id} data-demo={`agent-${meta.id}`}>
          <DetailSection title={header} actions={decisionButtons(meta.name)}>
            {meta.id === "categorizer" &&
              (r.kept as CategorizerProposal[]).map((p) => (
                <DetailRow key={p.account} label={p.account}>
                  <span className="font-medium">
                    {p.abstain ? "Abstained" : `${p.part330_category} · ${p.dp_ownership_ind} · ${p.claims_category}`}
                  </span>
                  {r.flags.disagreements.includes(p.account) && (
                    <Badge variant="accent4" className="ml-2">
                      Differs from engine path
                    </Badge>
                  )}
                  <span className="block text-on-surface-primary-subtle">{p.rationale}</span>
                  {p.citations.map((x, i) => (
                    <span key={i} className="block">
                      <CiteButton c={x} onCite={onCite} />
                    </span>
                  ))}
                </DetailRow>
              ))}
            {meta.id === "matcher" &&
              (r.kept as MatcherPair[]).map((p) => (
                <DetailRow key={`${p.a}-${p.b}`} label={`${p.a} / ${p.b}`}>
                  <span className="font-medium capitalize">{p.decision === "same" ? "Same person (proposed)" : p.decision}</span>
                  <span className="mt-1 flex flex-wrap gap-1">
                    {Object.entries(p.components).map(([k, v]) => (
                      <Badge key={k} variant={v === "match" ? "success" : v === "mismatch" ? "accent4" : "neutral"}>
                        {k.replace(/_/g, " ")}: {v}
                      </Badge>
                    ))}
                  </span>
                  <span className="block text-on-surface-primary-subtle">{p.rationale}</span>
                  <span className="block text-xs">
                    {p.decision === "same"
                      ? p.needsApproval
                        ? "No strong identifier: held for human approval. Balances are not combined."
                        : "Strong identifier present. The engine combines balances only after the specialist confirms."
                      : "Owner groups stay separate."}
                  </span>
                </DetailRow>
              ))}
            {meta.id === "extractor" &&
              (r.kept as ExtractorFinding[]).map((f, i) => (
                <DetailRow key={i} label={f.role.replace(/_/g, " ")}>
                  <span className="font-medium">{f.party}</span>
                  <span className="block">
                    <CiteButton c={f} onCite={onCite} />
                  </span>
                </DetailRow>
              ))}
            <DetailRow label="Validators">
              <Checks r={r} />
            </DetailRow>
            {foot}
          </DetailSection>
          </div>
        );
      })}
    </div>
  );
}
