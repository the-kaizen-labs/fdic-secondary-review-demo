/** A seeded user the presenter can switch to. `home` is where switching to them lands. */
export type Persona = {
  id: string;
  name: string;
  title: string;
  email: string;
  office?: string;
  home: string;
};

/**
 * A system the prototype shows or talks about. Every outside system is `mocked` unless it is really called;
 * `canned` marks AI output replayed from a recording. The integrations page lists these so nobody mistakes a
 * mock for a live connection.
 */
export type Integration = {
  id: string;
  name: string;
  owner: string;
  purpose: string;
  status: "mocked" | "canned" | "live";
  note?: string;
};

export type AuditEvent = {
  id: string;
  at: string;
  actor: string;
  action: string;
  target?: string;
  detail?: string;
};

/** The sample entity. Replace it with the prototype's own entities and keep `audit`. */
export type SampleRecord = {
  id: string;
  title: string;
  status: string;
  owner: string;
  updatedAt: string;
  summary: string;
};

// build-prototype:types

export type DemoData = {
  records: SampleRecord[];
  audit: AuditEvent[];
  // build-prototype:data-keys
};
