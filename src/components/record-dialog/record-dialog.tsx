"use client";

import { InlineMessage, StandardDialog } from "@the-kaizen-labs/taproot/uds";
import type { FormEvent, ReactNode } from "react";

import { canDismiss } from "./field-errors";

/**
 * A create/edit dialog. The body scrolls and the actions stay fixed in the footer (Taproot's StandardDialog footer),
 * submit is wired to the body's form by id, and the dialog cannot be dismissed while saving. Pass the mutation's
 * error as `error`; per-field messages belong on the inputs (see `fieldErrors`).
 */
export function RecordDialog({
  open,
  onOpenChange,
  title,
  description,
  formId,
  submitLabel = "Save",
  pending,
  error,
  onSubmit,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  formId: string;
  submitLabel?: string;
  pending: boolean;
  error?: string;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  children: ReactNode;
}) {
  return (
    <StandardDialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !canDismiss({ pending })) return;
        onOpenChange(next);
      }}
      title={title}
      description={description}
      footer={{
        primary: { label: submitLabel, type: "submit", form: formId, loading: pending, disabled: pending },
        secondary: { label: "Cancel", variant: "ghost", disabled: pending, onClick: () => onOpenChange(false) },
      }}
    >
      <form id={formId} className="space-y-4" onSubmit={onSubmit}>
        {children}
        {error && <InlineMessage variant="negative">{error}</InlineMessage>}
      </form>
    </StandardDialog>
  );
}
