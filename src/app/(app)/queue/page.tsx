"use client";

import { createDataTableConfig, DataTable } from "@the-kaizen-labs/taproot/datatable";
import { Button } from "@the-kaizen-labs/taproot/uds";
import { toast } from "@the-kaizen-labs/taproot/uds/toast";
import { CheckCheck, ListChecks } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";

import { EXCEPTION_TYPES } from "@/demo/cases";

import { ListEmpty } from "@/components/list/list-empty";
import { FULL_PAGE_TABLE, TablePageBody } from "@/components/list/table-page";
import { CaseStatusBadge, ConfirmationBadge, Difference, TierBadge } from "@/components/review/badges";
import { NoteDialog } from "@/components/review/note-dialog";
import { Page, PageHeader } from "@/components/shell/page";
import { newId, useDemo, usePersona } from "@/demo/store";
import { POLICY, useQueueRows, type QueueRow } from "@/demo/workspace";
import { formatCents } from "@/lib/format";

const ALL = "all";
const opts = (xs: string[]) => [ALL, ...xs];

/** The queue's filters start from the URL, so overview tiles open the matching view. Remounts when the URL changes. */
export default function QueuePage() {
  return (
    <Suspense>
      <QueueFromUrl />
    </Suspense>
  );
}

function QueueFromUrl() {
  const params = useSearchParams();
  return <Queue key={params.toString()} params={params} />;
}

function Queue({ params }: { params: URLSearchParams }) {
  const initialParam = (key: string) => params.get(key) ?? ALL;
  const persona = usePersona();
  const rows = useQueueRows();
  const update = useDemo((s) => s.update);
  const log = useDemo((s) => s.log);
  const [clearing, setClearing] = useState<QueueRow[] | "all" | null>(null);
  const canAct = persona.id !== "auditor";
  const ready = useMemo(() => rows.filter((r) => r.status === "Ready to clear"), [rows]);
  const [initial] = useState(() => ({
    destination: initialParam("destination"),
    tier: initialParam("tier"),
    confirmation: initialParam("confirmation"),
    source: initialParam("source"),
    exception: initialParam("exception"),
    needsPerson: initialParam("needsPerson") === "yes" ? "Needs a person" : ALL,
  }));
  const router = useRouter();

  const config = useMemo(
    () =>
      createDataTableConfig<QueueRow>()({
        columns: [
          { key: "id", header: "Owner group", pin: "left", size: 128, minSize: 112, href: (r) => `/case?id=${r.id}` },
          { key: "subject", header: "Depositor / title", size: 280, minSize: 200 },
          { key: "exceptionType", header: "Exception type", size: 200, minSize: 170 },
          { key: "kind", header: "Review type", size: 220, minSize: 180 },
          { key: "tier", header: "Risk tier", size: 112, minSize: 100, render: (v) => <TierBadge tier={String(v)} /> },
          { key: "destination", header: "Routed to", size: 150, minSize: 130 },
          {
            key: "confirmation",
            header: "Primary proposal",
            size: 150,
            minSize: 140,
            render: (v) => <ConfirmationBadge value={String(v)} />,
          },
          {
            key: "difference",
            header: "Difference",
            size: 132,
            minSize: 120,
            render: (v) => <Difference cents={v as number | null} />,
          },
          { key: "balance", header: "Closing total", size: 150, minSize: 130, render: (v) => <span className="tabular-nums">{formatCents(Number(v))}</span> },
          {
            key: "insured",
            header: "Secondary insured",
            size: 160,
            minSize: 140,
            render: (v) => (v === null ? <span className="text-on-surface-primary-subtle">Pending</span> : <span className="tabular-nums">{formatCents(Number(v))}</span>),
          },
          { key: "primaryInsured", header: "Primary insured", size: 150, minSize: 130, render: (v) => <span className="tabular-nums">{formatCents(Number(v))}</span> },
          { key: "reason", header: "Routing reason", size: 320, minSize: 220, maxSize: Number.MAX_SAFE_INTEGER },
          { key: "status", header: "Status", size: 160, minSize: 140, render: (v) => <CaseStatusBadge status={String(v)} /> },
          { key: "assignee", header: "Assignee", size: 160, minSize: 140 },
          { key: "agents", header: "SI agents", size: 180, minSize: 150 },
          { key: "category", header: "Category", size: 200, minSize: 160 },
          { key: "source", header: "Population", size: 150, minSize: 130 },
        ],
        search: { placeholder: "Search group, depositor or type" },
        filters: [
          {
            key: "exceptionType",
            label: "Exception type",
            type: "radio",
            options: opts([...EXCEPTION_TYPES, "Primary proposal variance", "Balance threshold", "None"]),
            defaultValue: initial.exception,
          },
          {
            key: "needsPerson",
            label: "Needs a person",
            type: "radio",
            options: opts(["Needs a person", "Clears by rule"]),
            defaultValue: initial.needsPerson,
          },
          { key: "tier", label: "Risk tier", type: "radio", options: opts(["High", "Elevated", "Routine"]), defaultValue: initial.tier },
          {
            key: "destination",
            label: "Routed to",
            type: "radio",
            options: opts(["Sample and clear", "Specialist", "Supervisor", "Counsel"]),
            defaultValue: initial.destination,
          },
          {
            key: "confirmation",
            label: "Primary proposal",
            type: "radio",
            options: opts(["Confirmed", "Not confirmed", "Pending"]),
            defaultValue: initial.confirmation,
          },
          {
            key: "status",
            label: "Status",
            type: "radio",
            options: opts(["Open", "Ready to clear", "Cleared", "Awaiting sign-off", "Evidence requested", "Escalated", "Accepted"]),
            defaultValue: ALL,
          },
          { key: "category", label: "Category", type: "multiselect", options: ["Single (SGL)", "Joint (JNT)", "Trust (REV / IRR)", "Agency / escrow (BUS-ESC)", "Business (BUS)", "Unmapped"] },
          {
            key: "source",
            label: "Population",
            type: "radio",
            options: opts(["Golden fixture", "Evidence corpus", "Generated"]),
            defaultValue: initial.source,
          },
        ],
        ...FULL_PAGE_TABLE,
      }),
    [initial],
  );

  function clear(target: QueueRow[] | "all", rationale: string) {
    const eligible = target === "all" ? ready : target.filter((r) => r.status === "Ready to clear");
    const skipped = target === "all" ? 0 : target.length - eligible.length;
    const batchId = newId("SC");
    update((d) => ({
      ...d,
      batches: [
        ...d.batches,
        {
          id: batchId,
          at: new Date().toISOString(),
          actor: persona.name,
          rationale,
          policyVersion: POLICY.id,
          scope: target === "all" ? "all-ready" : eligible.map((r) => r.id),
          count: eligible.length,
        },
      ],
    }));
    log({
      action: "Sampled and cleared",
      target: `${eligible.length.toLocaleString()} routine owner groups (batch ${batchId})`,
      detail: rationale,
    });
    toast.success(
      `Cleared ${eligible.length.toLocaleString()} routine groups${skipped ? `; skipped ${skipped} not routed to sample and clear` : ""}.`,
    );
  }

  return (
    <Page>
      <PageHeader
        title="Work queue"
        description="Every owner group with the primary proposal, the secondary recomputation and where the policy routed it"
      />
      <TablePageBody>
        <DataTable
          aria-label="Work queue"
          layout="full-page"
          classNames={{ toolbar: "border-t-0", scroll: "[scrollbar-gutter:auto] [scrollbar-width:none]" }}
          config={config.config}
          stateMode="local"
          clientPagination
          enableColumnVisibility
          enableColumnResizing={false}
          enableRowSelection={canAct}
          bulkActions={
            canAct ? [{ label: "Sample and clear", icon: CheckCheck, onClick: (selected: QueueRow[]) => setClearing(selected) }] : []
          }
          toolbarActions={
            canAct && ready.length ? (
              <Button size="sm" variant="secondary" onClick={() => setClearing("all")}>
                <CheckCheck className="size-4" />
                Sample and clear all ready ({ready.length.toLocaleString()})
              </Button>
            ) : null
          }
          loadingLabel="Loading work queue"
          data={{ items: rows, total: rows.length, page: 1, pageSize: 20, pageCount: Math.max(1, Math.ceil(rows.length / 20)) }}
          getRowId={(r) => r.id}
          onRowClick={(r) => router.push(`/case?id=${r.id}`)}
          clientFilter={(r, { searchValue, filterValues }) => {
            const q = (searchValue ?? "").toLowerCase().trim();
            const eq = (k: keyof QueueRow) => {
              const v = filterValues[k];
              return !v || v === ALL || (Array.isArray(v) ? !v.length || v.includes(String(r[k])) : r[k] === v);
            };
            return (
              (!q || `${r.id} ${r.subject} ${r.kind}`.toLowerCase().includes(q)) &&
              eq("tier") &&
              eq("exceptionType") &&
              (!filterValues.needsPerson ||
                filterValues.needsPerson === ALL ||
                (filterValues.needsPerson === "Needs a person") === (r.destination !== "Sample and clear")) &&
              eq("destination") &&
              eq("confirmation") &&
              eq("status") &&
              eq("category") &&
              eq("source")
            );
          }}
          emptyState={<ListEmpty icon={<ListChecks />} title="No owner groups match" />}
        />
      </TablePageBody>
      {clearing && (
        <NoteDialog
          title={
            clearing === "all"
              ? `Sample and clear ${ready.length.toLocaleString()} routine groups`
              : `Sample and clear ${clearing.length} selected group(s)`
          }
          description={`Only groups the policy routed to sample and clear are cleared: confirmed, within thresholds, no exceptions. The ${Math.round(POLICY.thresholds.sampleRate * 100)}% quality sample stays with specialists. Policy ${POLICY.id}.`}
          confirmText="Clear with this rationale"
          defaultNote="Routine single-owner groups confirmed by recomputation; balances within limit; no exception flags. Quality sample retained per policy."
          onConfirm={(note) => clear(clearing, note)}
          onClose={() => setClearing(null)}
        />
      )}
    </Page>
  );
}
