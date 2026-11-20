import { Badge } from "@the-kaizen-labs/taproot/uds";

import { statusTone, type StatusTone } from "./status-tone";

const WARNING_CLASS = "bg-surface-highlight text-on-surface-highlight";

/**
 * A badge for per-row state that varies or needs action. Fixed roles, counts and "Admins only" are plain text.
 * Taproot's Badge has no warning variant, so warning uses the highlight surface tokens.
 */
export function StatusBadge({ status, tone = statusTone(status) }: { status: string; tone?: StatusTone }) {
  return tone === "warning" ? (
    <Badge variant="neutral" className={WARNING_CLASS}>
      {status}
    </Badge>
  ) : (
    <Badge variant={tone}>{status}</Badge>
  );
}
