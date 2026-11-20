import type { DemoData } from "../types";

/**
 * Named starting points for recordings and live demos: `?reset=1&scene=<name>` restores the seed, then applies the
 * scene. Use one when a scenario starts mid-story (a shift already open, a request already approved) instead of
 * clicking there on camera.
 */
export const scenes: Record<string, (data: DemoData) => DemoData> = {
  // "shift-open": (data) => ({ ...data, shifts: [...] }),
};
