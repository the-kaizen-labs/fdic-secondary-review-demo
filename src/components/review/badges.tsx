import { Badge } from "@the-kaizen-labs/taproot/uds";

import { formatCents } from "@/lib/format";

type V = "accent1" | "accent2" | "accent4" | "danger" | "neutral" | "success";

const TIER: Record<string, V> = { High: "accent4", Elevated: "accent1", Routine: "neutral" };
const CONF: Record<string, V> = { Confirmed: "success", "Not confirmed": "accent4", Pending: "neutral" };
const STATUS: Record<string, V> = {
  Accepted: "success",
  Cleared: "success",
  "Awaiting sign-off": "accent1",
  "Evidence requested": "accent2",
  Escalated: "accent4",
  "Ready to clear": "neutral",
  Open: "neutral",
};

export const TierBadge = ({ tier }: { tier: string }) => <Badge variant={TIER[tier] ?? "neutral"}>{tier}</Badge>;
export const ConfirmationBadge = ({ value }: { value: string }) => <Badge variant={CONF[value] ?? "neutral"}>{value}</Badge>;
export const CaseStatusBadge = ({ status }: { status: string }) => <Badge variant={STATUS[status] ?? "neutral"}>{status}</Badge>;

export function Difference({ cents }: { cents: number | null }) {
  if (cents === null) return <span className="text-on-surface-primary-subtle">Undetermined</span>;
  if (cents === 0) return <span className="tabular-nums">$0.00</span>;
  return (
    <span className="font-medium tabular-nums">
      {cents > 0 ? "+" : "−"}
      {formatCents(Math.abs(cents))}
    </span>
  );
}
