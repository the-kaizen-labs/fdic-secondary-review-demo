"use client";

import { ConfirmationDialog, Field, FieldLabel, Input, Textarea } from "@the-kaizen-labs/taproot/uds";
import { useState, type ReactNode } from "react";

/** A decision that needs a recorded rationale. Render it only while open so its form starts fresh. */
export function NoteDialog({
  title,
  description,
  confirmText,
  defaultNote = "",
  evidenceItem,
  children,
  onConfirm,
  onClose,
}: {
  title: string;
  description?: string;
  confirmText: string;
  defaultNote?: string;
  /** When set, the dialog asks for the specific evidence item, prefilled with this value. */
  evidenceItem?: string;
  children?: ReactNode;
  onConfirm: (note: string, evidenceItem?: string) => void;
  onClose: () => void;
}) {
  const [note, setNote] = useState(defaultNote);
  const [item, setItem] = useState(evidenceItem ?? "");
  const valid = note.trim().length >= 4 && (evidenceItem === undefined || item.trim().length >= 4);
  return (
    <ConfirmationDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={title}
      confirmText={confirmText}
      disabled={!valid}
      onConfirm={() => {
        if (!valid) return;
        onConfirm(note.trim(), evidenceItem === undefined ? undefined : item.trim());
        onClose();
      }}
      onCancel={onClose}
    >
      <div className="space-y-4">
        {description && <p className="text-sm text-on-surface-primary-subtle">{description}</p>}
        {children}
        {evidenceItem !== undefined && (
          <Field>
            <FieldLabel htmlFor="evidence-item">Evidence item needed</FieldLabel>
            <Input id="evidence-item" value={item} onChange={(e) => setItem(e.target.value)} />
          </Field>
        )}
        <Field>
          <FieldLabel htmlFor="review-note">Review note (recorded in the audit trail)</FieldLabel>
          <Textarea id="review-note" rows={4} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
      </div>
    </ConfirmationDialog>
  );
}
