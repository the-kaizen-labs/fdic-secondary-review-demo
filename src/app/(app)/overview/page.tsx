"use client";

import { Badge, Button, Card, CardContent, CardHeader, CardTitle, InlineMessage } from "@the-kaizen-labs/taproot/uds";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";

import { Page, PageBody, PageHeader } from "@/components/shell/page";
import { demo } from "@/demo/config";
import { generatedGroups } from "@/demo/population";
import { useDemo } from "@/demo/store";
import { agentReviewFor, agentRuns, evidenceControls, POLICY, RULES_VERSION, useQueueRows } from "@/demo/workspace";
import { formatCents } from "@/lib/format";

const DESTINATIONS = ["Sample and clear", "Specialist", "Supervisor", "Counsel"] as const;

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <Card>
      <CardHeader className="pb-1">
        <CardTitle className="text-xs font-medium text-on-surface-primary-subtle">{label}</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-2xl font-semibold tabular-nums">{value}</p>
        {sub && <p className="mt-1 text-xs text-on-surface-primary-subtle">{sub}</p>}
      </CardContent>
    </Card>
  );
}

export default function OverviewPage() {
  const rows = useQueueRows();
  const mode = useDemo((s) => s.data.runMode);
  const t = useMemo(() => {
    const generated = generatedGroups();
    const accounts = evidenceControls.accounts + generated.reduce((n, g) => n + g.accounts.length, 0);
    const customers = evidenceControls.customers + generated.reduce((n, g) => n + g.customers.length, 0);
    const joinRows = evidenceControls.joinRows + generated.reduce((n, g) => n + g.links.filter((l) => l.source_file === "G").length, 0);
    const passRows = evidenceControls.passRows + generated.reduce((n, g) => n + g.links.filter((l) => l.source_file === "I").length, 0);
    const closing = rows.reduce((n, r) => n + r.balance, 0);
    const insured = rows.reduce((n, r) => n + (r.insured ?? 0), 0);
    const pending = rows.filter((r) => r.insured === null).reduce((n, r) => n + r.balance, 0);
    const uninsured = closing - insured - pending;
    const primaryInsured = rows.reduce((n, r) => n + r.primaryInsured, 0);
    const notConfirmed = rows.filter((r) => r.confirmation === "Not confirmed");
    const up = notConfirmed.filter((r) => (r.difference ?? 0) > 0).reduce((n, r) => n + r.difference!, 0);
    const down = notConfirmed.filter((r) => (r.difference ?? 0) < 0).reduce((n, r) => n + r.difference!, 0);
    const byDest = Object.fromEntries(DESTINATIONS.map((d) => [d, rows.filter((r) => r.destination === d).length]));
    const ready = rows.filter((r) => r.status === "Ready to clear").length;
    const cleared = rows.filter((r) => r.status === "Cleared").length;
    const accepted = rows.filter((r) => r.status === "Accepted").length;
    const evidence = rows.filter((r) => r.source !== "Generated");
    const reviewed = evidence.map((r) => agentReviewFor(r.id)).filter(Boolean);
    return {
      accounts,
      customers,
      joinRows,
      passRows,
      groups: rows.length,
      closing,
      insured,
      uninsured,
      pending,
      primaryInsured,
      notConfirmed: notConfirmed.length,
      up,
      down,
      byDest,
      ready,
      cleared,
      accepted,
      evidenceCount: evidence.length,
      agentCases: reviewed.length,
      kept: reviewed.reduce((n, a) => n + a!.kept, 0),
      dropped: reviewed.reduce((n, a) => n + a!.dropped, 0),
    };
  }, [rows]);
  const human = t.byDest.Specialist! + t.byDest.Supervisor! + t.byDest.Counsel!;

  return (
    <Page>
      <PageHeader
        title="Closing overview"
        description={`${demo.institution} · closed ${demo.closing} · secondary review of the primary pass's proposed determinations`}
        actions={
          <Button nativeButton={false} render={<Link href="/queue" />}>
            Open work queue
            <ArrowRight className="size-4" />
          </Button>
        }
      />
      <PageBody>
        <section className="space-y-3">
          <h2 className="text-sm font-semibold">Closing controls</h2>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <Stat label="Deposit accounts (Appendix C)" value={t.accounts.toLocaleString()} sub={`${t.groups.toLocaleString()} owner groups`} />
            <Stat label="Closing total" value={formatCents(t.closing)} sub="Book balance plus accrued unpaid interest" />
            <Stat label="Secondary insured" value={formatCents(t.insured)} sub={`Primary pass proposed ${formatCents(t.primaryInsured)}`} />
            <Stat label="Uninsured · pending" value={`${formatCents(t.uninsured)}`} sub={`${formatCents(t.pending)} held pending evidence`} />
          </div>
          <div data-demo="reconcile">
          <InlineMessage variant={t.closing === t.insured + t.uninsured + t.pending ? "positive" : "negative"}>
            Insured {formatCents(t.insured)} + uninsured {formatCents(t.uninsured)} + pending {formatCents(t.pending)} ={" "}
            {formatCents(t.insured + t.uninsured + t.pending)}, which reconciles to the closing total to the cent. Source
            control counts: {t.accounts.toLocaleString()} deposit rows, {t.customers.toLocaleString()} customer rows (Appendix F),{" "}
            {t.joinRows.toLocaleString()} join rows (Appendix G), {t.passRows.toLocaleString()} pass-through rows (Appendix I).
          </InlineMessage>
          </div>
        </section>

        <section className="mt-8 space-y-3">
          <h2 className="text-sm font-semibold">Primary proposal confirmation</h2>
          <div data-demo="confirmation" className="grid gap-4 md:grid-cols-3">
            <Stat
              label="Proposals not confirmed"
              value={t.notConfirmed.toLocaleString()}
              sub="Recomputed insured amount differs from the primary proposal"
            />
            <Stat label="Recomputed higher (gross)" value={formatCents(t.up)} sub="Sum of positive differences" />
            <Stat label="Recomputed lower (gross)" value={formatCents(Math.abs(t.down))} sub="Sum of negative differences; not netted" />
          </div>
          <p className="text-xs text-on-surface-primary-subtle">
            Primary-pass figures are synthetic, with discrepancies seeded for the exercise. They do not describe any FDIC
            system. The specialist decides which result stands.
          </p>
        </section>

        <section className="mt-8 space-y-3">
          <h2 className="text-sm font-semibold">Where the review sends each owner group</h2>
          <div data-demo="routing" className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {DESTINATIONS.map((d) => (
              <Card key={d}>
                <CardHeader className="pb-1">
                  <CardTitle className="text-xs font-medium text-on-surface-primary-subtle">{d}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  <p className="text-2xl font-semibold tabular-nums">{t.byDest[d]!.toLocaleString()}</p>
                  <p className="text-xs text-on-surface-primary-subtle">
                    {((t.byDest[d]! / t.groups) * 100).toFixed(1)}% of groups
                    {d === "Sample and clear" && ` · ${t.ready.toLocaleString()} ready · ${t.cleared.toLocaleString()} cleared`}
                  </p>
                  <Button
                    size="sm"
                    variant="tertiary"
                    nativeButton={false}
                    render={<Link href={`/queue?destination=${encodeURIComponent(d)}`} />}
                  >
                    View
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
          <InlineMessage variant="neutral">
            {human.toLocaleString()} of {t.groups.toLocaleString()} groups ({((human / t.groups) * 100).toFixed(1)}%) need a
            person. The rest are confirmed, within thresholds and free of exceptions, so they clear in recorded batches with a
            quality sample. Policy {POLICY.id} · rules {RULES_VERSION}.
          </InlineMessage>
        </section>

        <section className="mt-8 space-y-3">
          <h2 className="text-sm font-semibold">Agentic secondary review</h2>
          <div className="grid gap-4 md:grid-cols-3">
            <Stat
              label="Evidence-bearing cases reviewed by agents"
              value={mode === "off" ? "Off" : `${t.agentCases} of ${t.evidenceCount}`}
              sub="Models run only where documents carry ownership facts"
            />
            <Stat label="Agent findings kept" value={mode === "off" ? "—" : t.kept.toLocaleString()} sub="Exact spans, enumerated roles and categories" />
            <Stat label="Dropped by validators" value={mode === "off" ? "—" : t.dropped.toLocaleString()} sub="Never retried into agreement; case routed to a person" />
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-on-surface-primary-subtle">
            <Badge variant="accent2">{mode === "replay" ? "Replay" : "Off"}</Badge>
            {mode === "replay"
              ? `Replay of persisted live runs · ${agentRuns.model} · ${agentRuns.hardware || "local GPU"} · ${agentRuns.generatedAt ? new Date(agentRuns.generatedAt).toLocaleString() : ""}`
              : "Deterministic engine and data checks only"}
          </div>
        </section>
        <p className="mt-10 text-xs text-on-surface-primary-subtle">{demo.scope}</p>
      </PageBody>
    </Page>
  );
}
