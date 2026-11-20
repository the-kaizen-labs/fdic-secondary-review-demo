"use client";

import { createDataTableConfig, DataTable } from "@the-kaizen-labs/taproot/datatable";
import { Badge } from "@the-kaizen-labs/taproot/uds";
import { Activity } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo } from "react";

import { ListEmpty } from "@/components/list/list-empty";
import { FULL_PAGE_TABLE, TablePageBody } from "@/components/list/table-page";
import { Page, PageHeader } from "@/components/shell/page";
import { agentReviewFor, agentRuns, useQueueRows } from "@/demo/workspace";

type Row = {
  id: string;
  caseId: string;
  agent: string;
  model: string;
  latency: number;
  tokensIn: number;
  tokensOut: number;
  kept: number;
  dropped: number;
  validators: string;
  startedAt: string;
};

export default function RunsPage() {
  const queue = useQueueRows();
  const router = useRouter();
  const rows = useMemo<Row[]>(
    () =>
      agentRuns.cases.flatMap((c) => {
        const review = agentReviewFor(c.caseId);
        return (review?.results ?? []).map((r) => ({
          id: `${c.caseId}-${r.run.agent}`,
          caseId: c.caseId,
          agent: r.run.agent,
          model: r.run.model,
          latency: r.run.latencyMs / 1000,
          tokensIn: r.run.promptTokens,
          tokensOut: r.run.completionTokens,
          kept: r.kept.length,
          dropped: r.dropped.length,
          validators: r.checks.every((x) => x.ok) ? "Passed" : `${r.checks.filter((x) => !x.ok).length} flagged`,
          startedAt: r.run.startedAt,
        }));
      }),
    [],
  );
  const caseCount = agentRuns.cases.length;
  const perCase = caseCount ? rows.reduce((n, r) => n + r.latency, 0) / caseCount : 0;
  const tokPerCase = caseCount ? rows.reduce((n, r) => n + r.tokensIn + r.tokensOut, 0) / caseCount : 0;
  const human = queue.filter((r) => r.destination !== "Sample and clear").length;

  const config = useMemo(
    () =>
      createDataTableConfig<Row>()({
        columns: [
          { key: "caseId", header: "Case", pin: "left", size: 120, minSize: 110, href: (r) => `/case?id=${r.caseId}` },
          { key: "agent", header: "Agent", size: 140, minSize: 120 },
          { key: "model", header: "Model", size: 140, minSize: 120 },
          { key: "latency", header: "Latency (s)", size: 120, minSize: 110, render: (v) => <span className="tabular-nums">{Number(v).toFixed(1)}</span> },
          { key: "tokensIn", header: "Tokens in", size: 120, minSize: 100, format: "number" },
          { key: "tokensOut", header: "Tokens out", size: 120, minSize: 100, format: "number" },
          { key: "kept", header: "Kept", size: 90, minSize: 80, format: "number" },
          { key: "dropped", header: "Dropped", size: 100, minSize: 90, format: "number" },
          {
            key: "validators",
            header: "Validators",
            size: 140,
            minSize: 120,
            render: (v) => <Badge variant={v === "Passed" ? "success" : "accent4"}>{String(v)}</Badge>,
          },
          { key: "startedAt", header: "Ran at", size: 200, minSize: 170, format: "datetime", maxSize: Number.MAX_SAFE_INTEGER },
        ],
        search: { placeholder: "Search case or agent" },
        filters: [{ key: "agent", label: "Agent", type: "radio", options: ["all", "categorizer", "matcher", "extractor", "reviewer", "router"], defaultValue: "all" }],
        ...FULL_PAGE_TABLE,
      }),
    [],
  );

  return (
    <Page>
      <PageHeader
        title="Run monitor"
        description={`${caseCount} evidence-bearing cases · ${rows.length} agent runs · ${perCase.toFixed(1)}s model time and ${Math.round(tokPerCase).toLocaleString()} tokens per case (measured) · ${agentRuns.model} on ${agentRuns.hardware || "local GPU"} · ${queue.length - human} groups cleared by rule, ${human} routed to people. No projected savings.`}
      />
      <TablePageBody>
        <DataTable
          aria-label="Agent runs"
          layout="full-page"
          classNames={{ toolbar: "border-t-0", scroll: "[scrollbar-gutter:auto] [scrollbar-width:none]" }}
          config={config.config}
          stateMode="local"
          clientPagination
          enableColumnResizing={false}
          data={{ items: rows, total: rows.length, page: 1, pageSize: 20, pageCount: Math.max(1, Math.ceil(rows.length / 20)) }}
          getRowId={(r) => r.id}
          onRowClick={(r) => router.push(`/case?id=${r.caseId}`)}
          clientFilter={(r, { searchValue, filterValues }) => {
            const q = (searchValue ?? "").toLowerCase();
            const a = filterValues.agent;
            return `${r.caseId} ${r.agent}`.toLowerCase().includes(q) && (!a || a === "all" || r.agent === a);
          }}
          emptyState={<ListEmpty icon={<Activity />} title="No agent runs yet" />}
        />
      </TablePageBody>
    </Page>
  );
}
