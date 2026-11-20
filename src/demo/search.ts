import { FileText, type LucideIcon } from "lucide-react";

import type { DemoData } from "./types";

export type SearchItem = { id: string; title: string; subtitle?: string; href: string };

/** One group of records the ⌘K palette searches. add-entity.mjs adds one per entity. */
export type SearchGroup = { heading: string; icon: LucideIcon; items: (data: DemoData) => SearchItem[] };

export const searchGroups: SearchGroup[] = [
  {
    heading: "Records",
    icon: FileText,
    items: (data) =>
      data.records.map((row) => ({ id: row.id, title: row.title, subtitle: row.status, href: `/records/${row.id}` })),
  },
  // build-prototype:search-groups
];
