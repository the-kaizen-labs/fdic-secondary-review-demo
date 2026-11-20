import { cn } from "@the-kaizen-labs/taproot/uds";
import type { ComponentProps } from "react";

/**
 * Two panes side by side from the xl breakpoint, stacked below it. `data-pair-group` marks the panes as a pair, so
 * the UX critics check that their section headings and first rows line up across the two columns. Keep related
 * sections in the same pane and give both panes the same top padding.
 */
export function DetailColumns({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-pair-group=""
      className={cn("grid w-full min-w-0 items-start gap-8 xl:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]", className)}
      {...props}
    />
  );
}

export function DetailPane({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="detail-pane" className={cn("min-w-0 space-y-8", className)} {...props} />;
}
