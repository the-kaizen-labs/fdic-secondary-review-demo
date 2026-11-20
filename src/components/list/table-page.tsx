"use client";

import { PageContent } from "@the-kaizen-labs/taproot/uds";
import type { ComponentProps } from "react";

/**
 * Pair with DataTable layout="full-page" inside Page. Taproot owns the gutters, column geometry and scrolling;
 * use the same table configuration for the initial placeholder and the settled table.
 */
export function TablePageBody(props: ComponentProps<typeof PageContent>) {
  return <PageContent {...props} layout="table" />;
}

/**
 * Spread into every full-page DataTable config. Without stickyPagination and persistentPagination the footer floats
 * under the last row instead of pinning to the bottom of the page.
 */
export const FULL_PAGE_TABLE = {
  pageSize: 20,
  persistentPagination: true,
  stickyPagination: true,
  containScroll: true,
} as const;
