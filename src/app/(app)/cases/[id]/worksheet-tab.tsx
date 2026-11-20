"use client";

import { Badge, InlineMessage } from "@the-kaizen-labs/taproot/uds";

import { DetailColumns, DetailPane } from "@/components/detail/detail-columns";
import { ConfirmationBadge, Difference } from "@/components/review/badges";
import { DetailRow, DetailSection } from "@/components/shell/page";
import { POLICY } from "@/demo/workspace";
import { formatCents } from "@/lib/format";

import type { CaseViewModel } from "./case-workspace";

export function confidenceComponents(view: CaseViewModel) {
  const { c, agents } = view;
  const out: { label: string; value: string; ok: boolean | null }[] = [];
  const spanTotal = agents ? agents.kept + agents.dropped : 0;
  out.push({
    label: "Evidence coverage",
    value: agents
      ? `${agents.kept} of ${spanTotal} agent assertions carry a valid, exact span`
      : c.citations.length
        ? `${c.citations.length} engine citations to source lines`
        : "No documents in this group",
    ok: agents ? agents.dropped === 0 : null,
  });
  out.push({
    label: "Agent–engine agreement",
    value: !agents
      ? "Agents not run"
      : agents.disagreements.length
        ? `Category differs on ${agents.disagreements.join(", ")}`
        : agents.strayFigures.length
          ? `Reviewer wrote figures not on the worksheet: ${agents.strayFigures.join(", ")}`
          : "Categories and explanation agree with the engine",
    ok: agents ? !agents.disagreements.length && !agents.strayFigures.length : null,
  });
  const matcher = agents?.results.find((r) => r.run.agent === "matcher");
  out.push({
    label: "Depositor matching",
    value: matcher
      ? (matcher.kept as { a: string; b: string; decision: string; components: Record<string, string> }[])
          .map((p) => `${p.a}/${p.b}: ${p.decision} (identifier ${p.components.identifier}, birth ${p.components.birth})`)
          .join("; ") || "No valid pair decisions"
      : c.aliasProposed || c.nearName
        ? "Candidate pair found by blocking; matcher not run"
        : "No candidate pairs",
    ok: matcher ? matcher.checks.every((x) => x.ok) : null,
  });
  const checks = agents?.results.flatMap((r) => r.checks) ?? [];
  out.push({
    label: "Validator results",
    value: agents ? `${checks.filter((x) => x.ok).length} of ${checks.length} checks passed` : "Not applicable",
    ok: agents ? checks.every((x) => x.ok) : null,
  });
  out.push({
    label: "Primary / secondary variance",
    value: c.pending
      ? "Undetermined while pending"
      : c.primary.variance
        ? `${c.primary.variance > 0 ? "+" : "−"}${formatCents(Math.abs(c.primary.variance))}`
        : "None",
    ok: c.pending ? null : !c.primary.variance,
  });
  return out;
}

export function WorksheetTab({ view, onCite }: { view: CaseViewModel; onCite: (doc: string, line: number) => void }) {
  const { c, policy } = view;
  const summary = c.checks.find((x) => /primary proposal/i.test(x));
  return (
    <div className="space-y-8 py-6">
      <div data-demo="confirmation">
      {c.pending ? (
        <InlineMessage variant="subtle">
          {formatCents(c.balance)} remains pending. Insured and uninsured amounts are undetermined, and acceptance stays
          disabled until ownership evidence arrives.
          {c.evidenceNeeded ? ` Needed: ${c.evidenceNeeded}.` : ""}
        </InlineMessage>
      ) : (
        <InlineMessage variant={c.primary.variance ? "negative" : "positive"}>{summary}</InlineMessage>
      )}
      </div>
      <DetailColumns>
        <DetailPane>
          <DetailSection title="Primary proposal confirmation">
            <DetailRow label="Primary basis">{c.primary.basis}</DetailRow>
            <DetailRow label="Primary insured">{formatCents(c.primary.insured)}</DetailRow>
            <DetailRow label="Recomputed insured">{c.pending ? "Pending" : formatCents(c.insured)}</DetailRow>
            <DetailRow label="Difference">
              <Difference cents={c.primary.variance} />
            </DetailRow>
            <DetailRow label="Result">
              <ConfirmationBadge value={c.confirmation} />
            </DetailRow>
          </DetailSection>
          <div data-demo="worksheet">
          <DetailSection title="Coverage worksheet (deterministic, integer cents)">
            {c.pending ? (
              <DetailRow label="Pending">{formatCents(c.balance)}</DetailRow>
            ) : (
              c.buckets.map((b, i) => (
                <DetailRow key={b.owner} label={`Owner group ${i + 1}`}>
                  <span className="block font-medium">{b.owner}</span>
                  <span className="tabular-nums">
                    {formatCents(b.balance)} closing · {formatCents(b.limit)} limit ·{" "}
                    <strong>{formatCents(b.insured)} insured</strong> · {formatCents(b.uninsured)} uninsured
                  </span>
                </DetailRow>
              ))
            )}
            <DetailRow label="Closing total">
              <span className="tabular-nums">
                {formatCents(c.balance)} = {formatCents(c.insured)} insured + {formatCents(c.uninsured)} uninsured +{" "}
                {formatCents(c.pending ? c.balance : 0)} pending
              </span>
            </DetailRow>
            <DetailRow label="Rule">12 CFR {c.rule} · {c.rulesVersion}</DetailRow>
          </DetailSection>
          </div>
          <DetailSection title="Basis for review">
            {c.checks.map((x, i) => (
              <DetailRow key={i} label={`Check ${i + 1}`}>
                {x}
              </DetailRow>
            ))}
            {c.citations.map((ct) => (
              <DetailRow key={`${ct.doc}-${ct.line}-${ct.quote}`} label={`${ct.doc} · line ${ct.line}`}>
                <button type="button" className="text-left underline underline-offset-2 hover:no-underline" onClick={() => onCite(ct.doc, ct.line)}>
                  {ct.quote}
                </button>
              </DetailRow>
            ))}
          </DetailSection>
        </DetailPane>
        <DetailPane>
          <DetailSection title="Routing (versioned policy)">
            <DetailRow label="Risk tier">{policy.tier}</DetailRow>
            <DetailRow label="Routed to">{policy.destination}</DetailRow>
            {policy.triggers.map((t) => (
              <DetailRow key={t.code} label={t.code}>
                {t.label} → {t.destination}
              </DetailRow>
            ))}
            <DetailRow label="Policy">{POLICY.id}</DetailRow>
          </DetailSection>
          <DetailSection title="Confidence measures">
            {confidenceComponents(view).map((x) => (
              <DetailRow key={x.label} label={x.label}>
                <span className="mr-2">{x.value}</span>
                {x.ok !== null && <Badge variant={x.ok ? "success" : "accent4"}>{x.ok ? "Pass" : "Review"}</Badge>}
              </DetailRow>
            ))}
            <DetailRow label="Note">
              <span className="text-on-surface-primary-subtle">
                These are components, not a probability of coverage. A person decides which result stands.
              </span>
            </DetailRow>
          </DetailSection>
          <DetailSection title="Reviewer disposition">
            <DetailRow label="Next step">{c.action}</DetailRow>
            <DetailRow label="Scenario">{c.reason}</DetailRow>
          </DetailSection>
        </DetailPane>
      </DetailColumns>
    </div>
  );
}
