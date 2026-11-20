import type { ReactNode } from "react";

import { AdminShell } from "@/components/shell/app-shell";

/** Every screen of the prototype lives in this route group, inside the shell. */
export default function AppLayout({ children }: { children: ReactNode }) {
  return <AdminShell>{children}</AdminShell>;
}
