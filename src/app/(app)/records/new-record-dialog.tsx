"use client";

import { Button, Input, Label, Textarea } from "@the-kaizen-labs/taproot/uds";
import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { Fragment, useState, type FormEvent } from "react";

import { requiredErrors, type FieldErrors } from "@/components/record-dialog/field-errors";
import { RecordDialog } from "@/components/record-dialog/record-dialog";
import { newId, useDemo, usePersona } from "@/demo/store";

/** Reference create dialog: required-field check, then a store update and an audit event. */
export function NewRecordDialog() {
  const router = useRouter();
  const persona = usePersona();
  const update = useDemo((state) => state.update);
  const log = useDemo((state) => state.log);
  const [open, setOpen] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formKey, setFormKey] = useState(0);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const found = requiredErrors(form, { title: "Title" });
    if (Object.keys(found).length > 0) return setErrors(found);
    const id = newId("rec");
    const title = String(form.get("title")).trim();
    update((data) => ({
      ...data,
      records: [
        {
          id,
          title,
          status: "Draft",
          owner: persona.name,
          updatedAt: new Date().toISOString(),
          summary: String(form.get("summary") ?? "").trim(),
        },
        ...data.records,
      ],
    }));
    log({ action: "Created", target: title });
    setOpen(false);
    router.push(`/records/${id}`);
  }

  return (
    <>
      <Button
        type="button"
        variant="primary"
        size="sm"
        onClick={() => {
          setErrors({});
          setFormKey((key) => key + 1);
          setOpen(true);
        }}
      >
        <Plus className="size-4" />
        New record
      </Button>
      <RecordDialog
        open={open}
        onOpenChange={setOpen}
        title="New record"
        formId="new-record-form"
        pending={false}
        onSubmit={onSubmit}
      >
        <Fragment key={formKey}>
          <div className="space-y-2">
            <Label htmlFor="record-title">Title</Label>
            <Input id="record-title" name="title" maxLength={200} aria-invalid={Boolean(errors.title)} />
            {errors.title && <p className="text-sm text-on-surface-danger">{errors.title}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="record-summary">Summary</Label>
            <Textarea id="record-summary" name="summary" rows={3} />
          </div>
        </Fragment>
      </RecordDialog>
    </>
  );
}
