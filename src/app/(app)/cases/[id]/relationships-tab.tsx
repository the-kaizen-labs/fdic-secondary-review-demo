"use client";

import { createDataTableConfig, DataTable } from "@the-kaizen-labs/taproot/datatable";
import { Badge } from "@the-kaizen-labs/taproot/uds";
import { Link2 } from "lucide-react";
import { useMemo } from "react";

import { ListEmpty } from "@/components/list/list-empty";
import { FULL_PAGE_TABLE } from "@/components/list/table-page";
import { formatCents } from "@/lib/format";

import type { CaseViewModel } from "./case-workspace";

type Row = {
  id: string;
  account: string;
  ownership: string;
  balance: number;
  customer: string;
  name: string;
  rel: string;
  bene: string;
  file: string;
  token: string;
  birth: string;
  flag: string;
};

const REL: Record<string, string> = {
  PRI: "Primary owner",
  SEC: "Secondary owner",
  MIN: "Minor owner",
  AGT: "Agent",
  BNF: "Beneficiary",
  TTE: "Trustee",
  CUS: "Custodian / non-owner",
};

export function RelationshipsTab({ view }: { view: CaseViewModel }) {
  const { c } = view;
  const rows = useMemo<Row[]>(() => {
    const ownerless = new Set(
      c.accounts
        .filter((a) => !c.links.some((l) => l.account === a.id && (l.source_file || "G") === "G" && ["PRI", "SEC", "MIN"].includes(l.rel_code)))
        .map((a) => a.id),
    );
    const omits = new Map(
      c.checks.flatMap((x) => {
        const m = x.match(/^(\S+) join omits (.+)\. Signed evidence/);
        return m ? [[m[1]!, m[2]!] as const] : [];
      }),
    );
    return c.links.map((l, i) => {
      const a = c.accounts.find((x) => x.id === l.account)!;
      const p = c.customers.find((x) => x.id === l.customer)!;
      return {
        id: `${l.account}-${l.customer}-${i}`,
        account: l.account,
        ownership: a?.ownership || "blank",
        balance: a ? a.balance + a.interest : 0,
        customer: l.customer,
        name: p?.name ?? "",
        rel: `${l.rel_code} · ${REL[l.rel_code] ?? l.rel_code}`,
        bene: l.bene_code || "—",
        file: l.source_file === "I" ? "Appendix I (pass-through)" : "Appendix G (join)",
        token: p?.token || "—",
        birth: p?.birth || "Unavailable",
        flag: ownerless.has(l.account)
          ? "No PRI, SEC or MIN row on this account"
          : omits.get(l.account) && l === c.links.findLast((x) => x.account === l.account)
            ? `Join omits ${omits.get(l.account)}, named in signed evidence`
            : "",
      };
    });
  }, [c]);

  const config = useMemo(
    () =>
      createDataTableConfig<Row>()({
        columns: [
          { key: "account", header: "DP_Acct_Identifier", pin: "left", size: 160, minSize: 140 },
          { key: "ownership", header: "DP_Ownership_Ind", size: 150, minSize: 130 },
          { key: "balance", header: "Balance + interest", size: 160, minSize: 140, render: (v) => <span className="tabular-nums">{formatCents(Number(v))}</span> },
          { key: "customer", header: "CS_Cust_Identifier", size: 160, minSize: 140 },
          { key: "name", header: "Customer", size: 220, minSize: 180 },
          { key: "rel", header: "CS_Rel_Code", size: 190, minSize: 160 },
          { key: "bene", header: "CS_Bene_Code", size: 130, minSize: 110 },
          { key: "file", header: "Source file", size: 200, minSize: 170 },
          { key: "token", header: "Synthetic identity token", size: 190, minSize: 160 },
          { key: "birth", header: "Birth year", size: 120, minSize: 100 },
          {
            key: "flag",
            header: "Data check",
            size: 280,
            minSize: 200,
            maxSize: Number.MAX_SAFE_INTEGER,
            render: (v) => (v ? <Badge variant="accent4">{String(v)}</Badge> : <span className="text-on-surface-primary-subtle">—</span>),
          },
        ],
        filters: [],
        ...FULL_PAGE_TABLE,
      }),
    [],
  );

  return (
    <DataTable
      aria-label="Account-to-party records"
      layout="full-page"
      classNames={{ toolbar: "border-t-0", scroll: "[scrollbar-gutter:auto] [scrollbar-width:none]" }}
      config={config.config}
      stateMode="local"
      clientPagination
      enableColumnResizing={false}
      data={{ items: rows, total: rows.length, page: 1, pageSize: 20, pageCount: Math.max(1, Math.ceil(rows.length / 20)) }}
      getRowId={(r) => r.id}
      emptyState={<ListEmpty icon={<Link2 />} title="No join rows" />}
    />
  );
}
