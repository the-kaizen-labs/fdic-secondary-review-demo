export type StatusTone = "neutral" | "success" | "warning" | "danger";

/**
 * The one status-to-color mapping, shared by badges, calendar chips and map pins. Red only means failure or
 * cancelled; something that needs attention is warning, not danger. Extend a list rather than adding a color.
 */
const TONES: Record<StatusTone, readonly string[]> = {
  neutral: ["draft", "pending", "scheduled", "inactive", "archived", "open"],
  success: ["active", "approved", "completed", "confirmed", "paid", "done"],
  warning: ["needs-review", "on-hold", "overdue", "at-risk", "expiring"],
  danger: ["failed", "cancelled", "canceled", "rejected", "error"],
};

const BY_STATUS = new Map<string, StatusTone>(
  (Object.entries(TONES) as [StatusTone, readonly string[]][]).flatMap(([tone, statuses]) =>
    statuses.map((status) => [status, tone] as const),
  ),
);

export function normalizeStatus(status: string): string {
  return status
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, "-");
}

/** Unknown statuses are neutral, never an invented color. */
export function statusTone(status: string): StatusTone {
  return BY_STATUS.get(normalizeStatus(status)) ?? "neutral";
}
