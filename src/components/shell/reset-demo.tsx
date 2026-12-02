"use client";

import { Button, ConfirmationDialog } from "@the-kaizen-labs/taproot/uds";
import { toast } from "@the-kaizen-labs/taproot/uds/toast";
import { RotateCcw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { personas } from "@/demo/fixtures";
import { restartWithGuide } from "@/demo/guide/control";
import { useDemo } from "@/demo/store";

/** Always-visible reset: restores the seeded closing, clears every reviewer action, returns to the specialist's home. */
export function ResetDemoButton() {
  const [open, setOpen] = useState(false);
  const reset = useDemo((s) => s.reset);
  const router = useRouter();
  return (
    <>
      <Button size="sm" variant="secondary" onClick={() => setOpen(true)} aria-label="Reset demo">
        <RotateCcw className="size-4" />
        <span className="max-md:hidden">Reset demo</span>
      </Button>
      {open && (
        <ConfirmationDialog
          open
          onOpenChange={(o) => !o && setOpen(false)}
          title="Reset the demo?"
          description="This clears every review action, sign-off and batch clear in this browser and restores the seeded closing. You'll start again as the claims specialist, and if the guided walkthrough is on, it starts over at step 1."
          confirmText="Reset demo"
          onConfirm={() => {
            reset();
            setOpen(false);
            toast.success("Demo reset to the seeded closing");
            // With the guided walkthrough on, start it over at step 1; otherwise go to the specialist's home.
            if (!restartWithGuide()) router.push(personas[0]!.home);
          }}
          onCancel={() => setOpen(false)}
        />
      )}
    </>
  );
}
