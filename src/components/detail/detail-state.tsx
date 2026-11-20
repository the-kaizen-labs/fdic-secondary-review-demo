import { Empty, EmptyActions, EmptyDescription, EmptyTitle } from "@the-kaizen-labs/taproot/uds";
import type { ReactNode } from "react";

/** A record that does not exist (or is not yours): say so and link back to the list. */
export function DetailNotFound({ title, description, back }: { title: string; description: string; back: ReactNode }) {
  return (
    <Empty>
      <EmptyTitle>{title}</EmptyTitle>
      <EmptyDescription>{description}</EmptyDescription>
      <EmptyActions>{back}</EmptyActions>
    </Empty>
  );
}
