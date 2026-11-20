"use client";

import { createDataTableConfig, DataTable } from "@the-kaizen-labs/taproot/datatable";
import { Files } from "lucide-react";
import { useMemo, type ReactNode } from "react";

import { ListEmpty } from "@/components/list/list-empty";
import { FULL_PAGE_TABLE, TablePageBody } from "@/components/list/table-page";
import { Page, PageHeader } from "@/components/shell/page";
import { StatusBadge } from "@/components/status/status-badge";
import { useDemo } from "@/demo/store";
import type { SampleRecord } from "@/demo/types";

import { NewRecordDialog } from "./new-record-dialog";

const TABLE_ACTIONS: ReactNode[] = [<NewRecordDialog key="new" />];

/**
 * Reference list page (Taproot full-page DataTable over demo data). Copy it per entity: swap the columns, the
 * filters and the row link, and keep the structure.
 */
export function RecordsTable() {
  const records = useDemo((state) => state.data.records);
  const statuses = useMemo(() => ["all", ...new Set(records.map((record) => record.status))], [records]);

  // The config must be stable across renders: a new object per render resets table state.
  const config = useMemo(
    () =>
      createDataTableConfig<SampleRecord>()({
        columns: [
          { key: "title", header: "Title", pin: "left", size: 320, minSize: 220, href: (row) => `/records/${row.id}` },
          {
            key: "status",
            header: "Status",
            size: 160,
            minSize: 140,
            render: (value) => <StatusBadge status={String(value)} />,
          },
          { key: "owner", header: "Owner", size: 200, minSize: 160, maxSize: Number.MAX_SAFE_INTEGER },
          { key: "updatedAt", header: "Updated", format: "date", size: 144, minSize: 128, maxSize: 184 },
        ],
        search: { placeholder: "Search records" },
        filters: [{ key: "status", label: "Status", type: "radio", options: statuses, defaultValue: "all" }],
        ...FULL_PAGE_TABLE,
      }),
    [statuses],
  );

  return (
    <Page>
      <PageHeader title="Records" />
      <TablePageBody>
        <DataTable
          aria-label="Records"
          layout="full-page"
          classNames={{ toolbar: "border-t-0", scroll: "[scrollbar-gutter:auto] [scrollbar-width:none]" }}
          config={config.config}
          stateMode="local"
          clientPagination
          enableColumnVisibility
          enableColumnResizing={false}
          toolbarActions={TABLE_ACTIONS}
          loadingLabel="Loading records"
          data={{
            items: records,
            total: records.length,
            page: 1,
            pageSize: 20,
            pageCount: Math.max(1, Math.ceil(records.length / 20)),
          }}
          getRowId={(row) => row.id}
          clientFilter={(row, { searchValue, filterValues }) => {
            const text = (searchValue ?? "").toLowerCase().trim();
            const status = filterValues.status;
            return (
              `${row.id} ${row.title} ${row.owner}`.toLowerCase().includes(text) &&
              (!status || status === "all" || row.status === status)
            );
          }}
          emptyState={<ListEmpty icon={<Files />} title="No records match" />}
        />
      </TablePageBody>
    </Page>
  );
}
