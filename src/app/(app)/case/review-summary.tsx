"use client";

import { AiTextBlock, Badge, InlineMessage } from "@the-kaizen-labs/taproot/uds";
import { ArrowRight, Check, CircleAlert, FileText, Landmark } from "lucide-react";
import { useMemo } from "react";

import { Difference } from "@/components/review/badges";
import { needsSignOff, POLICY } from "@/demo/workspace";
import { formatCents } from "@/lib/format";
import type { CategorizerProposal, ExtractorFinding, MatcherPair } from "@/si/validators";

import type { CaseViewModel } from "./case-workspace";
import { confidenceComponents } from "./worksheet-tab";

const norm = (s: string) => s.toLowerCase().replace(/[^a-z ]/g, " ").replace(/\s+/g, " ").trim();
const ROLE_LABEL: Record<string, string> = {
  grantor: "Grantor",
  trustee: "Trustee",
  beneficiary: "Beneficiary",
  contingent_beneficiary: "Contingent beneficiary",
  co_owner: "Co-owner",
  agent: "Agent",
  principal: "Principal",
  custodian: "Custodian",
  signer_not_owner: "Signer, not owner",
  "missing owner list": "Owner list missing",
  depositor: "Depositor",
};
const REL: Record<string, string> = {
  PRI: "Primary owner",
  SEC: "Secondary owner",
  MIN: "Minor owner",
  AGT: "Agent",
  BNF: "Beneficiary",
  TTE: "Trustee",
  CUS: "Custodian",
};

type EvidenceHit = { role: string; doc: string; line: number; source: string };
type ReconRow = {
  name: string;
  evidence: EvidenceHit[];
  bank: { account: string; code: string; file: string }[];
  status: "match" | "evidence-only" | "bank-only" | "conflict";
  note: string;
};

/** Parties named in signed evidence (validated agent findings plus engine-cited lines) set beside the bank's join rows. */
export function reconcile(view: CaseViewModel): ReconRow[] {
  const { c, agents } = view;
  const ev = new Map<string, { name: string; hits: EvidenceHit[] }>();
  const add = (name: string, hit: EvidenceHit) => {
    const k = norm(name);
    if (!k) return;
    const cur = ev.get(k) ?? { name, hits: [] };
    if (!cur.hits.some((h) => h.role === hit.role && h.doc === hit.doc)) cur.hits.push(hit);
    ev.set(k, cur);
  };
  for (const ct of c.citations) {
    const b = ct.quote.match(/beneficiary:\s*([^.]+)/i);
    if (b) add(b[1]!.trim(), { role: "beneficiary", doc: ct.doc, line: ct.line, source: "Engine" });
    const g = ct.quote.match(/Sole grantor:\s*([^.]+)/i);
    if (g) add(g[1]!.trim(), { role: "grantor", doc: ct.doc, line: ct.line, source: "Engine" });    // Ledger lines allocate shares by customer key: "C81 24000000 cents".
    for (const m of ct.quote.matchAll(/(C\d+) \d+ cents/g)) {
      const p = c.customers.find((x) => x.id === m[1]);
      if (p) add(p.name, { role: "principal", doc: ct.doc, line: ct.line, source: "Engine" });
    }
  }
  const ex = agents?.results.find((r) => r.run.agent === "extractor");
  // Only signed documents count as evidence here; the bank's own Appendix rows are the other side of the comparison.
  for (const f of (ex?.kept ?? []) as ExtractorFinding[])
    if (c.documents[f.doc]) add(f.party, { role: f.role, doc: f.doc, line: f.line, source: "Extractor" });

  const bank = new Map<string, { name: string; rows: ReconRow["bank"] }>();
  for (const l of c.links) {
    const p = c.customers.find((x) => x.id === l.customer);
    if (!p) continue;
    const k = norm(p.name);
    const cur = bank.get(k) ?? { name: p.name, rows: [] };
    cur.rows.push({
      account: l.account,
      code: `${l.rel_code}${l.bene_code ? `/${l.bene_code}` : ""}`,
      file: l.source_file === "I" ? "Appendix I" : "Appendix G",
    });
    bank.set(k, cur);
  }
  const out: ReconRow[] = [];
  for (const k of new Set([...ev.keys(), ...bank.keys()])) {
    const e = ev.get(k),
      b = bank.get(k);
    const roles = new Set(e?.hits.map((h) => h.role) ?? []);
    let status: ReconRow["status"] = e && b ? "match" : e ? "evidence-only" : "bank-only";
    let note = "";
    if (status === "evidence-only") note = "Named in signed evidence; no row in the bank's join";
    if (status === "bank-only") note = "In the bank's join; not named in the documents reviewed";
    if (e && b && roles.has("contingent_beneficiary") && !roles.has("beneficiary") && b.rows.some((r) => r.code.startsWith("BNF")))
      {
        status = "conflict";
        note = "Coded as a beneficiary, but the documents make this person contingent";
      }
    if (e && b && roles.has("beneficiary") && b.rows.length && !b.rows.some((r) => r.code.startsWith("BNF")) && !roles.has("grantor"))
      {
        status = "conflict";
        note = "Beneficiary in the documents, but the join carries no BNF row";
      }
    // A beneficiary named on one account's evidence but missing from that account's join rows.
    if (status === "match" && roles.has("beneficiary")) {
      const docAccounts = new Set(
        (e?.hits ?? []).flatMap((h) => c.documents[h.doc]?.accounts ?? []).filter((a) => c.accounts.some((x) => x.id === a)),
      );
      const missing = [...docAccounts].filter((a) => !b!.rows.some((r) => r.account === a && r.code.startsWith("BNF")));
      if (missing.length) {
        status = "conflict";
        note = `Missing from the join on ${missing.join(", ")}`;
      }
    }
    out.push({ name: e?.name ?? b!.name, evidence: e?.hits ?? [], bank: b?.rows ?? [], status, note });
  }
  // Accounts with no owner row at all: the gap is the missing owner list itself.
  for (const a of c.accounts) {
    const owners = c.links.filter((l) => l.account === a.id && ["PRI", "SEC", "MIN"].includes(l.rel_code));
    if (owners.length) continue;
    const absent = Object.entries(c.documents)
      .flatMap(([doc, d]) => d.lines.map((line, i) => ({ doc, line: i + 1, text: line })))
      .find((x) => /absent|not delivered|maintained separately/i.test(x.text));
    out.push({
      name: `Owners of ${a.id}`,
      evidence: absent ? [{ role: "missing owner list", doc: absent.doc, line: absent.line, source: "Engine" }] : [],
      bank: [],
      status: "conflict",
      note: absent ? "No owner row in the join, and the documents say the owner schedule was not delivered" : "No PRI, SEC or MIN row in the join",
    });
  }
  const order = { conflict: 0, "evidence-only": 1, "bank-only": 2, match: 3 };
  return out.sort((x, y) => order[x.status] - order[y.status] || x.name.localeCompare(y.name));
}

const STATUS_BADGE: Record<ReconRow["status"], { v: "success" | "accent4" | "accent1" | "neutral"; t: string }> = {
  match: { v: "success", t: "Agrees" },
  conflict: { v: "accent4", t: "Gap" },
  "evidence-only": { v: "accent4", t: "Missing from bank records" },
  "bank-only": { v: "neutral", t: "Not in documents" },
};

export function ReviewSummary({ view, onCite }: { view: CaseViewModel; onCite: (doc: string, line: number) => void }) {
  const { c, policy, agents } = view;
  const recon = useMemo(() => reconcile(view), [view]);
  const gaps = recon.filter((r) => r.status === "conflict" || r.status === "evidence-only");
  const reviewer = agents?.results.find((r) => r.run.agent === "reviewer");
  const explanation = reviewer?.kept[0] as { explanation: string; rule_section?: string; citations?: { doc?: unknown; line?: unknown; quote?: unknown }[] } | undefined;
  const cites = (explanation?.citations ?? []).filter((x) => x.doc && x.line);
  const categorizer = agents?.results.find((r) => r.run.agent === "categorizer");
  const matcher = agents?.results.find((r) => r.run.agent === "matcher");
  const extractor = agents?.results.find((r) => r.run.agent === "extractor");
  const byRole = new Map<string, Set<string>>();
  for (const f of ((extractor?.kept ?? []) as ExtractorFinding[]).filter((x) => c.documents[x.doc])) byRole.set(f.role, (byRole.get(f.role) ?? new Set()).add(f.party));

  const verdict = c.pending
    ? `Cannot be confirmed yet: ${formatCents(c.balance)} is held pending`
    : c.primary.variance
      ? `Primary proposal not confirmed: recomputed insured is ${formatCents(Math.abs(c.primary.variance))} ${c.primary.variance > 0 ? "higher" : "lower"}`
      : `Recomputation confirms the primary proposal of ${formatCents(c.primary.insured)} insured`;
  const tone = c.pending ? "border-stroke-strong" : c.primary.variance ? "border-stroke-strong" : "border-stroke-default";

  return (
    <div className="space-y-6 py-6">
      <section data-demo="verdict" className={`rounded-lg border ${tone} bg-surface-primary p-5`}>
        <div className="flex flex-wrap items-center gap-2">
          {c.pending || c.primary.variance ? <CircleAlert className="size-5" /> : <Check className="size-5" />}
          <h2 className="text-lg font-semibold [text-wrap:balance]">{verdict}</h2>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-4">
          {[
            ["Primary pass proposed", formatCents(c.primary.insured)],
            ["Recomputed insured", c.pending ? "Pending" : formatCents(c.insured)],
          ].map(([k, v]) => (
            <div key={k} className="rounded-md bg-surface-secondary px-3 py-2">
              <div className="text-xs text-on-surface-primary-subtle">{k}</div>
              <div className="text-lg font-semibold tabular-nums">{v}</div>
            </div>
          ))}
          <div className="rounded-md bg-surface-secondary px-3 py-2">
            <div className="text-xs text-on-surface-primary-subtle">Difference</div>
            <div className="text-lg font-semibold">
              <Difference cents={c.primary.variance} />
            </div>
          </div>
          <div className="rounded-md bg-surface-secondary px-3 py-2">
            <div className="text-xs text-on-surface-primary-subtle">Closing total</div>
            <div className="text-lg font-semibold tabular-nums">{formatCents(c.balance)}</div>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2 text-xs">
          <Badge variant="accent1">{c.exceptionType === "None" ? "No exception" : c.exceptionType}</Badge>
          <Badge variant="neutral">12 CFR {c.rule}</Badge>
          <Badge variant="neutral">Routed to {policy.destination}</Badge>
          {needsSignOff(policy) && <Badge variant="accent4">Supervisor sign-off required</Badge>}
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <div className="min-w-0 space-y-6">
          {explanation ? (
            <div data-demo="explanation">
              <AiTextBlock
                title={`What the review found · ${explanation.rule_section || `12 CFR ${c.rule}`}`}
                content={[{ text: explanation.explanation, footnotes: cites.map((_, i) => `s${i}`) }]}
                sources={cites.map((x, i) => ({
                  key: `s${i}`,
                  label: `${String(x.doc)} · line ${String(x.line)}`,
                  fact: "Cited line",
                  quote: String(x.quote),
                }))}
                sourcesLabel="Cited lines"
              />
              <p className="mt-2 text-xs text-on-surface-primary-subtle">
                Secondary reviewer agent ({agents?.model}, replayed). It explains the deterministic worksheet; every dollar figure
                was checked against it.
              </p>
            </div>
          ) : (
            <section data-demo="explanation" className="rounded-lg border border-stroke-default p-4">
              <h3 className="text-sm font-semibold">What the review found</h3>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
                {c.checks.slice(0, 4).map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
              <p className="mt-2 text-xs text-on-surface-primary-subtle">
                {view.mode === "off" ? "SI run mode is Off: engine findings only." : "Engine findings. Agents were not run on this group."}
              </p>
            </section>
          )}

          {recon.some((r) => r.evidence.length > 0) && (
            <section data-demo="recon" className="rounded-lg border border-stroke-default">
              <header className="flex flex-wrap items-center justify-between gap-2 border-b border-stroke-default px-4 py-3">
                <h3 className="text-sm font-semibold">Bank records vs. signed evidence</h3>
                <span className="text-xs text-on-surface-primary-subtle">
                  {gaps.length ? `${gaps.length} gap${gaps.length === 1 ? "" : "s"} found` : "No gaps between the join and the documents"}
                </span>
              </header>
              <div className="grid grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,1fr)] gap-x-4 border-b border-stroke-default px-4 py-2 text-xs font-medium text-on-surface-primary-subtle">
                <span>Party</span>
                <span className="flex items-center gap-1">
                  <Landmark className="size-3.5" /> Bank join (Appendix G / I)
                </span>
                <span className="flex items-center gap-1">
                  <FileText className="size-3.5" /> Signed evidence
                </span>
              </div>
              <ul>
                {recon.map((r) => (
                  <li
                    key={r.name}
                    className={`grid grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,1fr)] gap-x-4 border-b border-stroke-default px-4 py-3 text-sm last:border-b-0 ${r.status === "conflict" || r.status === "evidence-only" ? "bg-surface-secondary" : ""}`}
                  >
                    <span className="min-w-0">
                      <span className="block font-medium">{r.name}</span>
                      <Badge variant={STATUS_BADGE[r.status].v} className="mt-1">
                        {STATUS_BADGE[r.status].t}
                      </Badge>
                      {r.note && <span className="mt-1 block text-xs text-on-surface-primary-subtle">{r.note}</span>}
                    </span>
                    <span className="min-w-0 text-xs">
                      {r.bank.length ? (
                        r.bank.map((b, i) => (
                          <span key={i} className="block">
                            {b.account} · {b.code} {REL[b.code.split("/")[0]!] ? `(${REL[b.code.split("/")[0]!]})` : ""} · {b.file}
                          </span>
                        ))
                      ) : (
                        <span className="font-medium">No join row</span>
                      )}
                    </span>
                    <span
                      className="min-w-0 space-y-1 text-xs"
                      data-demo={r.status !== "match" && r.status !== "bank-only" && r.evidence.length ? "recon-cite" : undefined}
                    >
                      {r.evidence.length ? (
                        r.evidence.slice(0, 3).map((h, i) => (
                          <button
                            key={i}
                            type="button"
                            onClick={() => onCite(h.doc, h.line)}
                            className="-mx-1 block rounded px-1 py-0.5 text-left underline underline-offset-2 hover:bg-surface-secondary hover:no-underline"
                          >
                            {ROLE_LABEL[h.role] ?? h.role} · {h.doc.replace(/_/g, " ").slice(0, 38)} line {h.line}
                          </button>
                        ))
                      ) : (
                        <span className="text-on-surface-primary-subtle">Not named</span>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <div className="min-w-0 space-y-6">
          <section data-demo="decision" className="rounded-lg border border-stroke-strong bg-surface-primary p-4">
            <h3 className="text-sm font-semibold">Your decision</h3>
            <p className="mt-1 text-sm">{c.action}</p>
            {c.evidenceNeeded && (
              <p className="mt-2 text-sm">
                <span className="font-medium">Evidence needed: </span>
                {c.evidenceNeeded}
              </p>
            )}
            <ul className="mt-3 space-y-1 text-xs text-on-surface-primary-subtle">
              {policy.triggers.map((t) => (
                <li key={t.code} className="flex gap-1">
                  <ArrowRight className="mt-0.5 size-3 shrink-0" />
                  {t.label} → {t.destination}
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-on-surface-primary-subtle">
              Use the actions at the top of the page. Policy {POLICY.id}.
            </p>
          </section>

          {agents && (
            <section className="rounded-lg border border-stroke-default p-4">
              <h3 className="text-sm font-semibold">What the agents identified</h3>
              <dl className="mt-2 space-y-2 text-sm">
                {(categorizer?.kept as CategorizerProposal[] | undefined)?.map((p) => (
                  <div key={p.account}>
                    <dt className="text-xs text-on-surface-primary-subtle">Category · {p.account}</dt>
                    <dd>{p.abstain ? "Abstained (routed to a person)" : `${p.part330_category} · ${p.claims_category}`}</dd>
                  </div>
                ))}
                {[...byRole.entries()].map(([role, names]) => (
                  <div key={role}>
                    <dt className="text-xs text-on-surface-primary-subtle">{ROLE_LABEL[role] ?? role}</dt>
                    <dd>{[...names].join(", ")}</dd>
                  </div>
                ))}
                {(matcher?.kept as MatcherPair[] | undefined)?.map((p) => (
                  <div key={`${p.a}${p.b}`}>
                    <dt className="text-xs text-on-surface-primary-subtle">
                      Depositor match · {p.a} / {p.b}
                    </dt>
                    <dd>
                      {p.decision === "same" ? "Same person (proposed)" : p.decision === "different" ? "Different people" : "Undetermined"} ·
                      identifier {p.components.identifier}, birth year {p.components.birth}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          )}

          <section data-demo="confidence" className="rounded-lg border border-stroke-default p-4">
            <h3 className="text-sm font-semibold">Confidence measures</h3>
            <ul className="mt-2 space-y-2 text-sm">
              {confidenceComponents(view).map((x) => (
                <li key={x.label} className="flex items-start justify-between gap-3">
                  <span className="min-w-0">
                    <span className="block text-xs text-on-surface-primary-subtle">{x.label}</span>
                    {x.value}
                  </span>
                  {x.ok !== null && <Badge variant={x.ok ? "success" : "accent4"}>{x.ok ? "Pass" : "Review"}</Badge>}
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-on-surface-primary-subtle">Components, not a probability of coverage.</p>
          </section>

          {c.source === "generated" && (
            <InlineMessage variant="subtle">
              Generated owner group: structured records only, no documents. Routed by the engine, data checks and the policy.
            </InlineMessage>
          )}
        </div>
      </div>
    </div>
  );
}
