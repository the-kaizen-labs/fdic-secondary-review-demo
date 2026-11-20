import { FolderSearch, type LucideIcon } from "lucide-react";

import type { DemoData } from "./types";
import { getCase } from "./workspace";

export type SearchItem = { id: string; title: string; subtitle?: string; href: string };

/** One group of records the ⌘K palette searches. */
export type SearchGroup = { heading: string; icon: LucideIcon; items: (data: DemoData) => SearchItem[] };

const EVIDENCE_IDS = [
  ...["101", "201", "301", "401", "501", "601", "701", "801"].map((n) => `SR-${n}`),
  ...Array.from({ length: 28 }, (_, i) => `EX-${String(i + 1).padStart(3, "0")}`),
];

export const searchGroups: SearchGroup[] = [
  {
    heading: "Evidence-bearing cases",
    icon: FolderSearch,
    items: () =>
      EVIDENCE_IDS.flatMap((id) => {
        const c = getCase(id);
        return c ? [{ id, title: `${id} · ${c.subject}`, subtitle: c.kind, href: `/case?id=${id}` }] : [];
      }),
  },
];
