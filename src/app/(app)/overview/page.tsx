"use client";

import { Badge, Button, InlineMessage } from "@the-kaizen-labs/taproot/uds";
import { ArrowRight, ChevronRight, PlayCircle } from "lucide-react";
import Link from "next/link";
import { useMemo, type ReactNode } from "react";

import { Page, PageBody, PageHeader } from "@/components/shell/page";
import { demo } from "@/demo/config";
import { EXCEPTION_TYPES } from "@/demo/cases";
import { generatedGroups } from "@/demo/population";
import { useDemo } from "@/demo/store";
import { agentReviewFor, agentRuns, evidenceControls, POLICY, RULES_VERSION, useQueueRows } from "@/demo/workspace";
import { formatCents } from "@/lib/format";

const DESTINATIONS = ["Sample and clear", "Specialist", "Supervisor", "Counsel"] as const;
const EXCEPTION_HELP: Record<string, string> = {
  "Account ownership": "Joint signatures, official items, deceased owners",
  "Depositor relationships": "Alias customer keys and near-name collisions",
  "Fiduciary capacity": "Escrow, agency and custodial pass-through",
  "Beneficiary information": "Trust and POD beneficiaries missing or changed",
  "Data quality": "Blank ownership codes, unmapped products, missing owner rows",
};
const q = (params: Record<string, string>) => `/queue?${new URLSearchParams(params).toString()}`;

/** A clickable tile: the whole card links to the queue view behind the number. */
function Tile({
  href,
  label,
  value,
  sub,
  demoId,
  children,
}: {
  href: string;
  label: string;
  value: string;
  sub?: ReactNode;
  demoId?: string;
  children?: ReactNode;
}) {
  return (
    <Link
      href={href}
      data-demo={demoId}
      className="group flex flex-col gap-1 rounded-lg border border-stroke-default bg-surface-primary p-4 transition-colors hover:border-stroke-strong hover:bg-surface-secondary"
    >
      <span className="flex items-center justify-between gap-2 text-xs font-medium text-on-surface-primary-subtle">
        {label}
        <ChevronRight className="size-4 shrink-0 opacity-40 transition-opacity group-hover:opacity-100" />
      </span>
      <span className="text-2xl font-semibold tabular-nums">{value}</span>
      {sub && <span className="text-xs text-on-surface-primary-subtle">{sub}</span>}
      {children}
    </Link>
  );
}

export default function OverviewPage() {
  const rows = useQueueRows();
  const mode = useDemo((s) => s.data.runMode);
  const t = useMemo(() => {
    const generated = generatedGroups();
    const accounts = evidenceControls.accounts + generated.reduce((n, g) => n + g.accounts.length, 0);
    const customers = evidenceControls.customers + generated.reduce((n, g) => n + g.customers.length, 0);
    const joinRows =
      evidenceControls.joinRows + generated.reduce((n, g) => n + g.links.filter((l) => l.source_file === "G").length, 0);
    const passRows =
      evidenceControls.passRows + generated.reduce((n, g) => n + g.links.filter((l) => l.source_file === "I").length, 0);
    const closing = rows.reduce((n, r) => n + r.balance, 0);
    const insured = rows.reduce((n, r) => n + (r.insured ?? 0), 0);
    const pending = rows.filter((r) => r.insured === null).reduce((n, r) => n + r.balance, 0);
    const uninsured = closing - insured - pending;
    const notConfirmed = rows.filter((r) => r.confirmation === "Not confirmed");
    const up = notConfirmed.filter((r) => (r.difference ?? 0) > 0).reduce((n, r) => n + r.difference!, 0);
    const down = notConfirmed.filter((r) => (r.difference ?? 0) < 0).reduce((n, r) => n + r.difference!, 0);
    const byDest = Object.fromEntries(DESTINATIONS.map((d) => [d, rows.filter((r) => r.destination === d).length]));
    const exceptions = EXCEPTION_TYPES.map((type) => {
      const xs = rows.filter((r) => r.exceptionType === type);
      return {
        type,
        count: xs.length,
        dollars: xs.reduce((n, r) => n + r.balance, 0),
        evidence: xs.filter((r) => r.source !== "Generated").length,
      };
    });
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
      primaryInsured: rows.reduce((n, r) => n + r.primaryInsured, 0),
      notConfirmed: notConfirmed.length,
      up,
      down,
      byDest,
      human: rows.filter((r) => r.destination !== "Sample and clear").length,
      exceptionTotal: exceptions.reduce((n, e) => n + e.count, 0),
      exceptions,
      variance: rows.filter((r) => r.exceptionType === "Primary proposal variance").length,
      threshold: rows.filter((r) => r.exceptionType === "Balance threshold").length,
      ready: rows.filter((r) => r.status === "Ready to clear").length,
      cleared: rows.filter((r) => r.status === "Cleared").length,
      evidenceCount: evidence.length,
      agentCases: reviewed.length,
      kept: reviewed.reduce((n, a) => n + a!.kept, 0),
      dropped: reviewed.reduce((n, a) => n + a!.dropped, 0),
    };
  }, [rows]);
  const pct = (n: number) => `${((n / t.groups) * 100).toFixed(1)}%`;
  const arrow = <ChevronRight aria-hidden="true" className="hidden size-5 self-center text-on-surface-primary-subtle md:block" />;

  return (
    <Page>
      <PageHeader
        title="Closing overview"
        description={`${demo.institution} · closed ${demo.closing} · secondary review of the primary pass's proposed determinations`}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" nativeButton={false} render={<Link href="/review-run" />}>
              <PlayCircle className="size-4" />
              Watch the agent review run
            </Button>
            <Button nativeButton={false} render={<Link href="/queue" />}>
              Open work queue
              <ArrowRight className="size-4" />
            </Button>
          </div>
        }
      />
      <PageBody>
        <section className="space-y-3">
          <h2 className="text-sm font-semibold">From closing extract to the reviews that need a person</h2>
          <div data-demo="funnel" className="grid items-stretch gap-2 md:grid-cols-[1fr_auto_1fr_auto_1fr_auto_1fr]">
            <Tile href="/queue" label="Deposit accounts" value={t.accounts.toLocaleString()} sub="Appendix C rows in this synthetic sample" />
            {arrow}
            <Tile href="/queue" label="Owner groups" value={t.groups.toLocaleString()} sub="Aggregated by owner and ownership capacity" />
            {arrow}
            <Tile
              href={q({ destination: "Sample and clear" })}
              label="Confirmed and routine"
              value={t.byDest["Sample and clear"]!.toLocaleString()}
              sub={`${pct(t.byDest["Sample and clear"]!)} of owner groups · clear in recorded batches with a ${Math.round(POLICY.thresholds.sampleRate * 100)}% quality sample`}
            />
            {arrow}
            <Tile
              href={q({ needsPerson: "yes" })}
              label="Need a person"
              value={t.human.toLocaleString()}
              sub={`${pct(t.human)} of owner groups · each arrives with a recomputed worksheet, flags and cited evidence`}
            />
          </div>
          <p className="text-xs text-on-surface-primary-subtle">
            FDIC&apos;s scenario: mapping and ingestion for an institution of about 16 million accounts takes 14 to 16 hours, and
            secondary review of the exceptions can take substantially longer. This workbench targets that secondary review. This
            demo uses a 50,000-account synthetic sample from the closing of a fictional larger covered institution.
          </p>
        </section>

        <section className="mt-8 space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-sm font-semibold">Exceptions that need additional review, in FDIC&apos;s categories</h2>
            <span className="text-xs text-on-surface-primary-subtle">
              {t.exceptionTotal.toLocaleString()} groups, plus {t.variance.toLocaleString()} primary-proposal variances and{" "}
              {t.threshold.toLocaleString()} balance-threshold reviews
            </span>
          </div>
          <div data-demo="exceptions" className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
            {t.exceptions.map((e) => (
              <Tile
                key={e.type}
                href={q({ exception: e.type })}
                label={e.type}
                value={e.count.toLocaleString()}
                sub={EXCEPTION_HELP[e.type]}
              >
                <span className="mt-1 flex flex-wrap gap-1">
                  <Badge variant="neutral">{formatCents(e.dollars)}</Badge>
                  {e.evidence > 0 && <Badge variant="accent2">{e.evidence} with documents</Badge>}
                </span>
              </Tile>
            ))}
          </div>
        </section>

        <section className="mt-8 space-y-3">
          <h2 className="text-sm font-semibold">Agentic secondary review</h2>
          <div data-demo="agents" className="grid gap-3 md:grid-cols-3">
            <Tile
              href="/review-run"
              label="Evidence-bearing exceptions reviewed by agents"
              value={mode === "off" ? "Off" : `${t.agentCases} of ${t.evidenceCount}`}
              sub="Models run only where documents carry ownership facts; calls scale with exceptions, not accounts"
            />
            <Tile
              href="/runs"
              label="Agent findings kept"
              value={mode === "off" ? "—" : t.kept.toLocaleString()}
              sub="Each with an exact quote from a document line"
            />
            <Tile
              href="/runs"
              label="Dropped by validators"
              value={mode === "off" ? "—" : t.dropped.toLocaleString()}
              sub="Never retried into agreement; the case goes to a person"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-on-surface-primary-subtle">
            <Badge variant="accent2">{mode === "replay" ? "Replay" : "Off"}</Badge>
            {mode === "replay"
              ? `Replay of persisted live runs · ${agentRuns.model} · ${agentRuns.hardware || "local GPU"}`
              : "Deterministic engine and data checks only"}
          </div>
        </section>

        <section className="mt-8 space-y-3">
          <h2 className="text-sm font-semibold">Closing controls</h2>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            <Tile href="/queue" label="Closing total" value={formatCents(t.closing)} sub="Book balance plus accrued unpaid interest" />
            <Tile
              href={q({ confirmation: "Confirmed" })}
              label="Secondary insured"
              value={formatCents(t.insured)}
              sub={`Primary pass proposed ${formatCents(t.primaryInsured)}`}
            />
            <Tile href="/queue" label="Uninsured" value={formatCents(t.uninsured)} sub="Above the applicable limit per owner and capacity" />
            <Tile
              href={q({ confirmation: "Pending" })}
              label="Held pending evidence"
              value={formatCents(t.pending)}
              sub="Never allocated until ownership is established"
            />
          </div>
          <div data-demo="reconcile">
            <InlineMessage variant={t.closing === t.insured + t.uninsured + t.pending ? "positive" : "negative"}>
              Insured + uninsured + pending = {formatCents(t.insured + t.uninsured + t.pending)}, which reconciles to the closing
              total to the cent. Source control counts: {t.accounts.toLocaleString()} deposit rows,{" "}
              {t.customers.toLocaleString()} customer rows (Appendix F), {t.joinRows.toLocaleString()} join rows (Appendix G),{" "}
              {t.passRows.toLocaleString()} pass-through rows (Appendix I).
            </InlineMessage>
          </div>
        </section>

        <section className="mt-8 space-y-3">
          <h2 className="text-sm font-semibold">Primary proposal confirmation</h2>
          <div data-demo="confirmation" className="grid gap-3 md:grid-cols-3">
            <Tile
              href={q({ confirmation: "Not confirmed" })}
              label="Proposals not confirmed"
              value={t.notConfirmed.toLocaleString()}
              sub="Recomputed insured amount differs from the primary proposal"
            />
            <Tile href={q({ confirmation: "Not confirmed" })} label="Recomputed higher (gross)" value={formatCents(t.up)} sub="Sum of positive differences" />
            <Tile
              href={q({ confirmation: "Not confirmed" })}
              label="Recomputed lower (gross)"
              value={formatCents(Math.abs(t.down))}
              sub="Sum of negative differences; not netted"
            />
          </div>
          <p className="text-xs text-on-surface-primary-subtle">
            Primary-pass figures are synthetic, with discrepancies seeded for the exercise. They do not describe any FDIC system.
            The specialist decides which result stands.
          </p>
        </section>

        <section className="mt-8 space-y-3">
          <h2 className="text-sm font-semibold">Where the review sends each owner group</h2>
          <div data-demo="routing" className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {DESTINATIONS.map((d) => (
              <Tile
                key={d}
                href={q({ destination: d })}
                label={d}
                value={t.byDest[d]!.toLocaleString()}
                sub={`${pct(t.byDest[d]!)} of owner groups${d === "Sample and clear" ? ` · ${t.ready.toLocaleString()} ready · ${t.cleared.toLocaleString()} cleared` : ""}`}
              />
            ))}
          </div>
          <p className="text-xs text-on-surface-primary-subtle">
            Policy {POLICY.id} · rules {RULES_VERSION}
          </p>
        </section>
        <p className="mt-10 text-xs text-on-surface-primary-subtle">{demo.scope}</p>
      </PageBody>
    </Page>
  );
}
