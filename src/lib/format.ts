const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

/** Store money as integer cents in fixtures so totals add up exactly; format only for display. */
export function formatCents(cents: number): string {
  return usd.format(cents / 100);
}

/** A date-only value (YYYY-MM-DD) is a calendar day, not an instant, so it is shown as written in every time zone. */
export function formatDate(iso: string): string {
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(iso);
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    ...(dateOnly ? { timeZone: "UTC" } : {}),
  });
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}
