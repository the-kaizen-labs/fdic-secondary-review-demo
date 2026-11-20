import type { Persona } from "../types";

/** Fictional FDIC DRR roles. The first persona is who the demo opens as after a reset. */
export const personas: Persona[] = [
  {
    id: "specialist",
    name: "Dana Whitfield",
    title: "Claims specialist",
    email: "dana.whitfield@drr.example",
    office: "DRR · Claims",
    home: "/overview",
  },
  {
    id: "supervisor",
    name: "Marcus Oyelaran",
    title: "Supervisory claims specialist",
    email: "marcus.oyelaran@drr.example",
    office: "DRR · Claims",
    home: "/queue",
  },
  {
    id: "auditor",
    name: "Renata Solis",
    title: "Read-only auditor",
    email: "renata.solis@oversight.example",
    office: "Internal review",
    home: "/activity",
  },
];
