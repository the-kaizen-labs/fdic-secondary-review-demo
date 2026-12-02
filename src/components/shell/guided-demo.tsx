"use client";

import { Button } from "@the-kaizen-labs/taproot/uds";
import { Compass } from "lucide-react";

import { startGuide } from "@/components/guide/guide-overlay";

/** Starts the guided walkthrough from a freshly reset demo. */
export function GuidedDemoButton() {
  return (
    <Button size="sm" variant="secondary" onClick={startGuide} aria-label="Start guided demo">
      <Compass className="size-4" />
      <span className="max-md:hidden">Guided demo</span>
    </Button>
  );
}
