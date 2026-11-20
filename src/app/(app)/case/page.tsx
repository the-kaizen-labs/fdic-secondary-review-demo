"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

import { CaseWorkspace } from "./case-workspace";

function CaseFromQuery() {
  const id = useSearchParams().get("id") ?? "";
  return <CaseWorkspace key={id} id={id} />;
}

/** One static page serves every owner group: /case?id=SR-101. */
export default function CasePage() {
  return (
    <Suspense>
      <CaseFromQuery />
    </Suspense>
  );
}
