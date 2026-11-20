"use client";

import { Badge, Empty, EmptyDescription, EmptyTitle } from "@the-kaizen-labs/taproot/uds";
import { useEffect, useMemo, useRef } from "react";

import type { CaseViewModel } from "./case-workspace";

type Mark = { source: string; label: string };
const BOILER = /^(PRIVACY ACT STATEMENT|PAPERWORK REDUCTION ACT NOTICE)/;

/** Every line cited by the engine or by a validated agent finding, keyed `${doc}:${line}`. */
export function citedLines(view: CaseViewModel): Map<string, Mark[]> {
  const marks = new Map<string, Mark[]>();
  const add = (doc: string, line: number, m: Mark) => marks.set(`${doc}:${line}`, [...(marks.get(`${doc}:${line}`) ?? []), m]);
  for (const ct of view.c.citations) add(ct.doc, ct.line, { source: "Engine", label: "Cited by the coverage worksheet" });
  for (const r of view.agents?.results ?? []) {
    if (r.run.agent === "extractor")
      for (const f of r.kept as { doc: string; line: number; role: string; party: string }[])
        add(f.doc, f.line, { source: "Extractor", label: `${f.role.replace(/_/g, " ")} · ${f.party}` });
    if (r.run.agent === "categorizer")
      for (const p of r.kept as { account: string; citations: { doc: string; line: number }[] }[])
        for (const ct of p.citations) add(ct.doc, ct.line, { source: "Categorizer", label: `basis for ${p.account}` });
    if (r.run.agent === "reviewer")
      for (const p of r.kept as { citations: { doc?: unknown; line?: unknown }[] }[])
        for (const ct of p.citations) add(String(ct.doc), Number(ct.line), { source: "Reviewer", label: "cited in explanation" });
  }
  return marks;
}

export function EvidenceTab({
  view,
  focus,
  onFocus,
}: {
  view: CaseViewModel;
  focus: { doc: string; line: number } | null;
  onFocus: (f: { doc: string; line: number }) => void;
}) {
  const docs = Object.entries(view.c.documents);
  const marks = useMemo(() => citedLines(view), [view]);
  const selected = focus?.doc && view.c.documents[focus.doc] ? focus.doc : docs[0]?.[0];
  const lineRef = useRef<HTMLLIElement | null>(null);
  useEffect(() => {
    lineRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [focus]);

  if (!docs.length)
    return (
      <div className="py-10">
        <Empty>
          <EmptyTitle>No evidence documents in this group</EmptyTitle>
          <EmptyDescription>
            Generated groups carry structured Appendix C, F and G records only. They were routed by data checks and the
            policy; agents run where documents carry ownership facts.
          </EmptyDescription>
        </Empty>
      </div>
    );

  const doc = view.c.documents[selected!]!;
  return (
    <div className="grid gap-6 py-6 lg:grid-cols-[18rem_minmax(0,1fr)]">
      <nav aria-label="Documents" className="space-y-1">
        {docs.map(([key, d]) => {
          const count = [...marks.keys()].filter((k) => k.startsWith(`${key}:`)).length;
          return (
            <button
              key={key}
              type="button"
              onClick={() => onFocus({ doc: key, line: 0 })}
              className={`w-full rounded-md border px-3 py-2 text-left text-sm ${key === selected ? "border-stroke-strong bg-surface-secondary" : "border-stroke-default hover:bg-surface-secondary"}`}
            >
              <span className="block font-medium">{d.title}</span>
              <span className="block truncate text-xs text-on-surface-primary-subtle">{key}</span>
              {count > 0 && (
                <Badge variant="accent2" className="mt-1">
                  {count} cited line{count === 1 ? "" : "s"}
                </Badge>
              )}
            </button>
          );
        })}
      </nav>
      <article aria-label={doc.title} className="min-w-0 rounded-md border border-stroke-default">
        <header className="border-b border-stroke-default px-4 py-3">
          <p className="text-sm font-semibold">{doc.title}</p>
          <p className="text-xs text-on-surface-primary-subtle">
            {selected} · accounts {doc.accounts.join(", ") || "referenced by title"} · synthetic, already transcribed
          </p>
        </header>
        <ol className="max-h-[60vh] overflow-auto py-2 text-sm">
          {doc.lines.map((text, i) => {
            const n = i + 1;
            if (doc.hidden.includes(n) || !text.trim() || /^\|[\s|:-]+\|?$/.test(text.trim())) return null;
            const cells = text.trim().startsWith("|") ? text.trim().replace(/^\||\|$/g, "").split("|").map((x) => x.trim()) : null;
            const m = marks.get(`${selected}:${n}`);
            const focused = focus !== null && focus.doc === selected && focus.line === n;
            if (BOILER.test(text))
              return (
                <li key={n} className="flex gap-3 px-4 py-1 text-xs text-on-surface-primary-subtle">
                  <span className="w-8 shrink-0 text-right tabular-nums">{n}</span>
                  <span>{text.split(".")[0]} (public form text, collapsed)</span>
                </li>
              );
            return (
              <li
                key={n}
                ref={focused ? lineRef : undefined}
                data-cited={m ? "true" : undefined}
                className={`flex gap-3 px-4 py-1 ${m ? "bg-surface-accent2-subtle" : ""} ${focused ? "outline outline-2 -outline-offset-2 outline-stroke-strong" : ""}`}
              >
                <span className="w-8 shrink-0 text-right text-xs leading-6 text-on-surface-primary-subtle tabular-nums">{n}</span>
                <span className={`min-w-0 flex-1 leading-6 ${text.startsWith("#") ? "font-semibold" : ""}`}>
                  {cells ? (
                    <span className="grid gap-3" style={{ gridTemplateColumns: `repeat(${cells.length}, minmax(0, 1fr))` }}>
                      {cells.map((x, j) => (
                        <span key={j} className="border-b border-stroke-default">
                          {x.replace(/\*\*/g, "")}
                        </span>
                      ))}
                    </span>
                  ) : (
                    text.replace(/^#+\s*/, "").replace(/\*\*/g, "")
                  )}
                  {m && (
                    <span className="ml-2 inline-flex flex-wrap gap-1 align-middle">
                      {m.map((x, j) => (
                        <Badge key={j} variant={x.source === "Engine" ? "neutral" : "accent2"}>
                          {x.source}: {x.label}
                        </Badge>
                      ))}
                    </span>
                  )}
                </span>
              </li>
            );
          })}
        </ol>
      </article>
    </div>
  );
}
