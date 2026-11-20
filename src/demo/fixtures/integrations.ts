import type { Integration } from "../types";

export const integrations: Integration[] = [
  {
    id: "system-of-record",
    name: "Agency system of record",
    owner: "Customer agency",
    purpose: "Source of the records shown in this prototype",
    status: "mocked",
    note: "Records are synthetic and stored in this browser only.",
  },
];
