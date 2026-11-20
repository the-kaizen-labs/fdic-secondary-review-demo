"use client";

import { createContext } from "react";

/** The top bar's breadcrumb slot. `PageHeader` portals its breadcrumbs here so they sit on the bar's midline. */
export const WorkspaceHeaderContext = createContext<HTMLDivElement | null>(null);
