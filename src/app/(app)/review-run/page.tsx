"use client";

import { Badge, Button, InlineMessage, Progress, ToggleGroup, ToggleGroupItem } from "@the-kaizen-labs/taproot/uds";
import { Check, Loader2, Pause, Play, RotateCcw, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";

import { Page, PageBody, PageHeader } from "@/components/shell/page";
import { route } from "@/engine/policy";
import { generatedGroups } from "@/demo/population";
import { useDemo } from "@/demo/store";
import { AGENTS, agentReviewFor, agentRuns, getCase, useQueueRows } from "@/demo/workspace";
import type { ExtractorFinding } from "@/si/validators";

type Step = { agent: string; name: string; start: number; end: number; kept: number; dropped: number; ok: boolean; error?: string };
type Item = { id: string; title: string; exception: string; start: number; end: number; steps: Step[]; preview: string };

const SPEEDS = [
  { v: "60", label: "60×" },
  { v: "200", label: "200×" },
  { v: "600", label: "600×" },
];

/** Replays the persisted live agent runs on a virtual clock, using each run's measured latency. */
export default function ReviewRunPage() {
  const mode = useDemo((s) => s.data.runMode);
  const rows = useQueueRows();
  const [detMs] = useState(() => {
    const t0 = performance.now();
    for (const g of generatedGroups()) route(g.policyInput);
    return performance.now() - t0;
  });
  const items = useMemo<Item[]>(() => {
    let t = 0;
    const out: Item[] = [];
    for (const cr of agentRuns.cases) {
      const review = agentReviewFor(cr.caseId);
      const c = getCase(cr.caseId);
      if (!review || !c) continue;
      const start = t;
      const steps: Step[] = review.results.map((r) => {
        const s = t;
        t += r.run.latencyMs;
        return {
          agent: r.run.agent,
          name: AGENTS.find((a) => a.id === r.run.agent)?.name ?? r.run.agent,
          start: s,
          end: t,
          kept: r.kept.length,
          dropped: r.dropped.length,
          ok: r.checks.every((x) => x.ok),
          error: r.run.error,
        };
      });
      const ex = review.results.find((r) => r.run.agent === "extractor")?.kept as ExtractorFinding[] | undefined;
      const f = ex?.[0];
      out.push({
        id: c.id,
        title: c.subject,
        exception: c.exceptionType,
        start,
        end: t,
        steps,
        preview: f ? `${f.role.replace(/_/g, " ")} · ${f.party}: “${f.quote.slice(0, 90)}”` : "",
      });
    }
    return out;
  }, []);
  const total = items.at(-1)?.end ?? 0;
  const byId = useMemo(() => new Map(rows.map((r) => [r.id, r])), [rows]);

  const [clock, setClock] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState("200");
  const last = useRef<number | null>(null);
  useEffect(() => {
    if (!playing) return;
    // A timer, not requestAnimationFrame, so the replay keeps advancing when the tab is in the background.
    last.current = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      const dt = now - (last.current ?? now);
      last.current = now;
      setClock((c) => {
        const next = Math.min(total, c + dt * Number(speed));
        if (next >= total) setPlaying(false);
        return next;
      });
    }, 50);
    return () => {
      window.clearInterval(id);
      last.current = null;
    };
  }, [playing, speed, total]);

  const done = items.filter((i) => i.end <= clock);
  const current = items.find((i) => i.start <= clock && i.end > clock);
  const kept = done.reduce((n, i) => n + i.steps.reduce((m, s) => m + s.kept, 0), 0);
  const dropped = done.reduce((n, i) => n + i.steps.reduce((m, s) => m + s.dropped, 0), 0);
  const dest = (d: string) => done.filter((i) => byId.get(i.id)?.destination === d).length;
  const finished = clock >= total && total > 0;
  const mins = (ms: number) => `${Math.floor(ms / 60000)}m ${String(Math.round((ms % 60000) / 1000)).padStart(2, "0")}s`;

  return (
    <Page>
      <PageHeader
        title="Agent review run"
        description="The deterministic pass recomputes and routes every owner group; agents then review only the exceptions that carry documents. Replay of persisted live runs, at each run's measured model time."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ToggleGroup variant="segmented" size="sm" value={[speed]} onValueChange={(v: string[]) => v[0] && setSpeed(v[0])} aria-label="Replay speed">
              {SPEEDS.map((s) => (
                <ToggleGroupItem key={s.v} value={s.v}>
                  {s.label}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
            <Button variant="secondary" size="sm" onClick={() => {
                setClock(0);
                setPlaying(false);
              }} aria-label="Restart run">
              <RotateCcw className="size-4" />
              Restart
            </Button>
            <Button size="sm" disabled={mode === "off" || finished} onClick={() => setPlaying((p) => !p)}>
              {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
              {playing ? "Pause" : clock > 0 ? "Resume" : "Start review run"}
            </Button>
          </div>
        }
      />
      <PageBody>
        {mode === "off" && (
          <InlineMessage variant="subtle">SI run mode is Off. Switch it to Replay in the top bar to replay the agent runs.</InlineMessage>
        )}
        <section data-demo="pipeline" className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          <div className="rounded-lg border border-stroke-default p-4">
            <p className="text-xs font-medium text-on-surface-primary-subtle">1 · Deterministic pass (every owner group)</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{rows.length.toLocaleString()} groups</p>
            <p className="text-sm">
              Recomputed and routed by policy in <span className="font-semibold tabular-nums">{detMs.toFixed(0)} ms</span> in this
              browser. No model involved.
            </p>
            <div className="mt-3 flex flex-wrap gap-1">
              <Badge variant="success">{rows.filter((r) => r.destination === "Sample and clear").length.toLocaleString()} confirmed and routine</Badge>
              <Badge variant="accent1">{rows.filter((r) => r.destination !== "Sample and clear").length.toLocaleString()} need a person</Badge>
              <Badge variant="accent2">{items.length} carry documents → agents</Badge>
            </div>
          </div>
          <div className="rounded-lg border border-stroke-default p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-xs font-medium text-on-surface-primary-subtle">2 · Agentic secondary review (exceptions with documents)</p>
              <p className="text-xs tabular-nums text-on-surface-primary-subtle">
                Model time {mins(clock)} of {mins(total)} · {agentRuns.model} · {speed}× replay
              </p>
            </div>
            <Progress value={total ? (clock / total) * 100 : 0} className="mt-2" aria-label="Run progress" />
            <div data-demo="counters" className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                ["Cases reviewed", `${done.length} of ${items.length}`],
                ["Findings kept", kept.toLocaleString()],
                ["Dropped by validators", dropped.toLocaleString()],
                ["Sent to supervisor / counsel", `${dest("Supervisor")} / ${dest("Counsel")}`],
              ].map(([k, v]) => (
                <div key={k} className="rounded-md bg-surface-secondary px-3 py-2">
                  <div className="text-xs text-on-surface-primary-subtle">{k}</div>
                  <div className="text-lg font-semibold tabular-nums">{v}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section data-demo="current" className="mt-6 rounded-lg border border-stroke-strong p-4">
          {current ? (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <Loader2 className="size-4 animate-spin" />
                <span className="font-semibold">
                  {current.id} · {current.title}
                </span>
                <Badge variant="accent1">{current.exception}</Badge>
              </div>
              <ol className="mt-3 grid gap-2 sm:grid-cols-5">
                {current.steps.map((s) => {
                  const state = clock >= s.end ? "done" : clock >= s.start ? "running" : "waiting";
                  return (
                    <li key={s.agent} className={`rounded-md border px-3 py-2 text-xs ${state === "running" ? "border-stroke-strong bg-surface-secondary" : "border-stroke-default"}`}>
                      <span className="flex items-center gap-1 font-medium">
                        {state === "done" ? (
                          s.ok ? <Check className="size-3.5" /> : <X className="size-3.5" />
                        ) : state === "running" ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : null}
                        {s.name}
                      </span>
                      <span className="text-on-surface-primary-subtle">
                        {state === "done"
                          ? s.error
                            ? "Timed out → person"
                            : `${s.kept} kept${s.dropped ? ` · ${s.dropped} dropped` : ""}`
                          : state === "running"
                            ? "Running"
                            : "Queued"}
                      </span>
                    </li>
                  );
                })}
              </ol>
              {current.preview && clock >= (current.steps.find((s) => s.agent === "extractor")?.end ?? Infinity) && (
                <p className="mt-3 text-sm text-on-surface-primary-subtle">Finding: {current.preview}</p>
              )}
            </>
          ) : (
            <p className="text-sm text-on-surface-primary-subtle">
              {finished
                ? `Run complete. ${items.length} exceptions reviewed; every flag below opens its case with the findings attached.`
                : "Press Start review run to replay the agents working the exception queue."}
            </p>
          )}
        </section>

        <section className="mt-6">
          <h2 className="mb-2 text-sm font-semibold">Reviewed exceptions ({done.length})</h2>
          <ul data-demo="results" className="divide-y divide-stroke-default rounded-lg border border-stroke-default">
            {done.length === 0 && <li className="px-4 py-3 text-sm text-on-surface-primary-subtle">None yet.</li>}
            {done.length > 0 && (
              <li
                aria-hidden="true"
                className="grid grid-cols-[6rem_minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)] gap-3 bg-surface-secondary px-4 py-2 text-xs font-medium text-on-surface-primary-subtle max-md:hidden"
              >
                <span>Owner group</span>
                <span>Depositor or account title</span>
                <span>Exception type</span>
                <span>Review result · agent findings</span>
                <span>Routed to</span>
              </li>
            )}
            {[...done].reverse().map((i) => {
              const r = byId.get(i.id);
              const k = i.steps.reduce((m, s) => m + s.kept, 0);
              const d = i.steps.reduce((m, s) => m + s.dropped, 0);
              return (
                <li key={i.id}>
                  <Link
                    href={`/case?id=${i.id}`}
                    className="grid grid-cols-[6rem_minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)] items-center gap-3 px-4 py-2 text-sm hover:bg-surface-secondary max-md:grid-cols-2"
                  >
                    <span className="font-medium">{i.id}</span>
                    <span className="truncate">{i.title}</span>
                    <span className="text-xs">{i.exception}</span>
                    <span className="text-xs">
                      {r?.confirmation === "Not confirmed" ? "Proposal not confirmed" : r?.confirmation === "Pending" ? "Held pending" : "Confirmed"} ·{" "}
                      {k} kept{d ? `, ${d} dropped` : ""}
                    </span>
                    <span>
                      <Badge variant={r?.destination === "Supervisor" || r?.destination === "Counsel" ? "accent4" : "neutral"}>
                        → {r?.destination}
                      </Badge>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
        <p className="mt-6 text-xs text-on-surface-primary-subtle">
          Measured on {agentRuns.hardware}. Real per-case model time is shown; the replay speed only compresses it for viewing. No
          projected savings.
        </p>
      </PageBody>
    </Page>
  );
}
