"use client";

import { ActivityLog, InlineMessage } from "@the-kaizen-labs/taproot/uds";

import { DetailRow, DetailSection } from "@/components/shell/page";
import { POLICY } from "@/demo/workspace";

import type { CaseViewModel } from "./case-workspace";

export function exportPacket(view: CaseViewModel) {
  const { c, policy, events, status, agents, mode } = view;
  const packet = {
    synthetic: true,
    notice: "Kaizen prototype. Fictional institution and records. Primary proposals are synthetic with seeded discrepancies.",
    exportedAt: new Date().toISOString(),
    case: { id: c.id, kind: c.kind, rule: `12 CFR ${c.rule}`, subject: c.subject, status },
    packetHash: c.hash,
    rulesVersion: c.rulesVersion,
    policyVersion: POLICY.id,
    runMode: mode,
    worksheet: { balance: c.balance, buckets: c.buckets, insured: c.insured, uninsured: c.uninsured, pending: c.pending ? c.balance : 0 },
    primary: c.primary,
    routing: policy,
    checks: c.checks,
    citations: c.citations,
    records: { accounts: c.accounts, customers: c.customers, links: c.links },
    agentRuns: agents?.results.map((r) => ({ run: r.run, validators: r.checks, kept: r.kept, dropped: r.dropped })) ?? [],
    reviewerHistory: events,
  };
  const url = URL.createObjectURL(new Blob([JSON.stringify(packet, null, 2)], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `${c.id}-review-packet.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function AuditTab({ view }: { view: CaseViewModel }) {
  const { c, events, agents } = view;
  return (
    <div className="space-y-8 py-6">
      <DetailSection title="Packet identity">
        <DetailRow label="Packet SHA-256">
          <span className="font-mono text-xs break-all">{c.hash}</span>
        </DetailRow>
        <DetailRow label="Rules version">{c.rulesVersion}</DetailRow>
        <DetailRow label="Policy version">{POLICY.id}</DetailRow>
        <DetailRow label="Agent run">{agents ? `${agents.model} · ${agents.startedAt}` : "None for this group"}</DetailRow>
      </DetailSection>
      <section data-demo="history" className="space-y-3">
        <h2 className="text-sm font-semibold">Reviewer history</h2>
        {events.length === 0 ? (
          <InlineMessage variant="subtle">No reviewer action recorded for this packet yet.</InlineMessage>
        ) : (
          <ActivityLog
            heading={false}
            entries={[...events].reverse().map((e) => ({
              id: e.id,
              action: e.action,
              actor: { name: e.actor },
              createdAt: e.at,
              metadata: e,
            }))}
            renderAction={(entry) => {
              const e = entry.metadata as unknown as (typeof events)[number];
              return {
                label: (
                  <>
                    <span className="font-medium">{e.actor}</span> {e.action.toLowerCase()}
                    <span className="mt-1 block rounded-md border border-stroke-default px-3 py-2 text-sm">“{e.note}”</span>
                    <span className="block text-xs text-on-surface-primary-subtle">
                      packet {e.packetHash.slice(0, 12)}… · {e.policyVersion} · {e.rulesVersion}
                      {e.runRef ? ` · ${e.runRef}` : ""}
                      {e.evidenceItem ? ` · requested: ${e.evidenceItem}` : ""}
                    </span>
                  </>
                ),
              };
            }}
          />
        )}
      </section>
    </div>
  );
}
