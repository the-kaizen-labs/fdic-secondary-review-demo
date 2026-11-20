"use client";

import { Tooltip, TooltipContent, TooltipTrigger, ToggleGroup, ToggleGroupItem } from "@the-kaizen-labs/taproot/uds";

import { useDemo } from "@/demo/store";
import { agentRuns } from "@/demo/workspace";

/** Run mode is visible on every screen. Replay shows persisted live runs; Off shows deterministic checks only. */
export function RunModeSwitch() {
  const mode = useDemo((s) => s.data.runMode);
  const update = useDemo((s) => s.update);
  const log = useDemo((s) => s.log);
  const set = (next: "replay" | "off") => {
    if (next === mode) return;
    update((d) => ({ ...d, runMode: next }));
    log({ action: "Changed run mode", target: next === "replay" ? "Replay" : "Off", detail: next === "replay" ? `Replay of persisted live runs · ${agentRuns.model}` : "Deterministic checks only" });
  };
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <div className="flex items-center gap-2 max-md:hidden">
            <span className="text-xs text-on-surface-primary-subtle">SI run mode</span>
            <ToggleGroup
              size="sm"
              variant="segmented"
              value={[mode]}
              onValueChange={(v: string[]) => v[0] && set(v[0] as "replay" | "off")}
              aria-label="SI run mode"
            >
              <ToggleGroupItem value="replay">Replay</ToggleGroupItem>
              <ToggleGroupItem value="off">Off</ToggleGroupItem>
            </ToggleGroup>
          </div>
        }
      />
      <TooltipContent>
        {mode === "replay"
          ? `Replay of persisted live runs · ${agentRuns.model || "model"} · validators re-run in this browser`
          : "Off: deterministic engine and data checks only"}
      </TooltipContent>
    </Tooltip>
  );
}
