export type FieldErrors = Record<string, string>;

/** Required-field check for prototype forms: every listed field must have a non-blank value. */
export function requiredErrors(form: FormData, fields: Record<string, string>): FieldErrors {
  const errors: FieldErrors = {};
  for (const [name, label] of Object.entries(fields)) {
    if (!String(form.get(name) ?? "").trim()) errors[name] = `Enter ${label.toLowerCase()}`;
  }
  return errors;
}

/** A dialog must not close (Esc, overlay click, Cancel) while it is saving. */
export function canDismiss(state: { pending: boolean }): boolean {
  return !state.pending;
}
