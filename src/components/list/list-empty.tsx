import { Empty, EmptyActions, EmptyDescription, EmptyIcon, EmptyTitle } from "@the-kaizen-labs/taproot/uds";
import type { ReactNode } from "react";

/** The empty state inside a table. Taproot's `Empty` renders `data-slot="empty"`, which the UX critics look for. */
export function ListEmpty({
  icon,
  title,
  description,
  actions,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <Empty>
      {icon && <EmptyIcon>{icon}</EmptyIcon>}
      <EmptyTitle>{title}</EmptyTitle>
      {description && <EmptyDescription>{description}</EmptyDescription>}
      {actions && <EmptyActions>{actions}</EmptyActions>}
    </Empty>
  );
}
