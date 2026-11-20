"use client";

import { Button } from "@the-kaizen-labs/taproot/uds";
import { toast } from "@the-kaizen-labs/taproot/uds/toast";
import { Check, Download, FileQuestion, RotateCcw, ShieldAlert, Signature, Undo2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { DetailNotFound } from "@/components/detail/detail-state";
import { CaseStatusBadge, TierBadge } from "@/components/review/badges";
import { NoteDialog } from "@/components/review/note-dialog";
import { Page, PageBody, PageHeader } from "@/components/shell/page";
import { TabbedPage } from "@/components/shell/tabbed-page";
import { useDemo, usePersona } from "@/demo/store";
import type { CaseAction } from "@/demo/types";
import { POLICY, needsSignOff, useCaseView } from "@/demo/workspace";
import { formatCents } from "@/lib/format";

import { AgentsTab } from "./agents-tab";
import { AuditTab, exportPacket } from "./audit-tab";
import { EvidenceTab } from "./evidence-tab";
import { RelationshipsTab } from "./relationships-tab";
import { ReviewSummary } from "./review-summary";
import { WorksheetTab } from "./worksheet-tab";

/** Prefilled notes keep a live demo moving; the presenter can edit every one. */
const DEFAULT_NOTES: Record<string, string> = {
  "SR-101": "Confirmed T-17 and P-08; one grantor, two distinct living eligible beneficiaries. Amounts reconcile to A101 and A102.",
  "SR-301": "Token X30, birth year 1982 and maintenance record I-21 establish one depositor. Combined worksheet accepted.",
  "SR-801": "Signed register E-19 discloses agency; ledger reconciles to A801. Amara Ford aggregated with direct A802.",
  "SR-201": "Agent join only and no client schedule. Holding $910,000.00 pending until Exhibit A reconciles.",
};

type Dialog = { action: CaseAction; title: string; confirm: string; evidence?: string; description?: string } | null;

export function CaseWorkspace({ id }: { id: string }) {
  const view = useCaseView(id);
  const persona = usePersona();
  const record = useDemo((s) => s.record);
  const [tab, setTab] = useState("summary");
  const [focus, setFocus] = useState<{ doc: string; line: number } | null>(null);
  const [dialog, setDialog] = useState<Dialog>(null);

  if (!view) {
    return (
      <Page>
        <PageHeader title="Owner group" leaf="Not found" />
        <PageBody>
          <DetailNotFound
            title="Owner group not found"
            description="Reset the demo data from the account menu, or open the group from the work queue."
            back={
              <Button variant="secondary" nativeButton={false} render={<Link href="/queue" />}>
                Back to work queue
              </Button>
            }
          />
        </PageBody>
      </Page>
    );
  }
  const { c, policy, events, status, agents, mode } = view;
  const signOff = needsSignOff(policy);
  const preparer = [...events].reverse().find((e) => e.action === "Submitted for sign-off")?.personaId;

  function act(action: CaseAction, note: string, evidenceItem?: string) {
    const err = record(c.id, events.length, {
      action,
      note,
      packetHash: c.hash,
      policyVersion: POLICY.id,
      rulesVersion: c.rulesVersion,
      runRef: agents ? `Replay of run · ${agents.model} · ${agents.startedAt}` : mode === "off" ? "Run mode off" : undefined,
      evidenceItem,
    });
    if (err) toast.error(err);
    else toast.success(`${action} · ${c.id}`);
  }

  const open = (d: NonNullable<Dialog>) => setDialog(d);
  const actions: React.ReactNode[] = [];
  const isSpecialist = persona.id === "specialist";
  const isSupervisor = persona.id === "supervisor";
  const settled = status === "Accepted" || status === "Cleared";
  if ((isSpecialist || isSupervisor) && settled)
    actions.push(
      <Button key="reopen" variant="secondary" size="sm" onClick={() => open({ action: "Reopened", title: `Reopen ${c.id}`, confirm: "Reopen" })}>
        <RotateCcw className="size-4" />
        Reopen
      </Button>,
    );
  if (isSpecialist && !settled && status !== "Awaiting sign-off") {
    actions.push(
      <Button key="esc" variant="secondary" size="sm" onClick={() => open({ action: "Escalated", title: `Escalate ${c.id}`, confirm: "Escalate" })}>
        <ShieldAlert className="size-4" />
        Escalate
      </Button>,
      <Button
        key="req"
        variant="secondary"
        size="sm"
        onClick={() =>
          open({
            action: "Evidence requested",
            title: `Request evidence for ${c.id}`,
            confirm: "Record request",
            evidence: c.evidenceNeeded ?? "",
            description: "Recorded locally. A real request needs an authorized destination and transmission workflow.",
          })
        }
      >
        <FileQuestion className="size-4" />
        Request evidence
      </Button>,
      <Button
        key="accept"
        size="sm"
        disabled={c.pending}
        title={c.pending ? "Resolve missing ownership evidence before accepting a worksheet" : undefined}
        onClick={() =>
          open({
            action: signOff ? "Submitted for sign-off" : "Accepted",
            title: signOff ? `Accept ${c.id} and submit for supervisor sign-off` : `Accept worksheet for ${c.id}`,
            confirm: signOff ? "Submit for sign-off" : "Accept worksheet",
            description: signOff
              ? `Policy ${POLICY.id} routes this group to ${policy.destination.toLowerCase()} review: a supervisor who did not prepare it must sign off.`
              : undefined,
          })
        }
      >
        <Check className="size-4" />
        {signOff ? "Accept and submit for sign-off" : "Accept worksheet"}
      </Button>,
    );
  }
  if (isSupervisor && status === "Awaiting sign-off") {
    const self = preparer === persona.id;
    actions.push(
      <Button
        key="return"
        variant="secondary"
        size="sm"
        onClick={() => open({ action: "Returned to specialist", title: `Return ${c.id} to the specialist`, confirm: "Return" })}
      >
        <Undo2 className="size-4" />
        Return
      </Button>,
      <Button
        key="sign"
        size="sm"
        disabled={self}
        title={self ? "The preparer cannot also approve" : undefined}
        onClick={() => open({ action: "Signed off", title: `Sign off ${c.id}`, confirm: "Sign off" })}
      >
        <Signature className="size-4" />
        Sign off
      </Button>,
    );
  }
  actions.push(
    <Button key="export" variant="tertiary" size="sm" onClick={() => exportPacket(view)}>
      <Download className="size-4" />
      Export packet
    </Button>,
  );

  const goToLine = (doc: string, line: number) => {
    setFocus({ doc, line });
    setTab("evidence");
  };

  return (
    <>
      <TabbedPage
        title={`${c.id} · ${c.kind}`}
        leaf={c.id}
        description={`${c.subject} · ${formatCents(c.balance)} · 12 CFR ${c.rule}`}
        actions={
          <div className="flex flex-wrap items-center justify-end gap-2">
            <TierBadge tier={policy.tier} />
            <CaseStatusBadge status={status} />
            {actions}
          </div>
        }
        value={tab}
        onValueChange={setTab}
        tabs={[
          {
            value: "summary",
            label: "Review summary",
            layout: "stacked",
            content: <ReviewSummary view={view} onCite={goToLine} />,
          },
          {
            value: "worksheet",
            label: "Worksheet",
            layout: "stacked",
            content: <WorksheetTab view={view} onCite={goToLine} />,
          },
          {
            value: "evidence",
            label: `Evidence (${Object.keys(c.documents).length})`,
            layout: "stacked",
            content: <EvidenceTab view={view} focus={focus} onFocus={setFocus} />,
          },
          { value: "relationships", label: "Relationships", layout: "table", content: <RelationshipsTab view={view} /> },
          { value: "agents", label: "Agent review", layout: "stacked", content: <AgentsTab view={view} onCite={goToLine} /> },
          { value: "audit", label: `Audit trail (${events.length})`, layout: "stacked", content: <AuditTab view={view} /> },
        ]}
      />
      {dialog && (
        <NoteDialog
          title={dialog.title}
          description={dialog.description}
          confirmText={dialog.confirm}
          evidenceItem={dialog.evidence}
          defaultNote={dialog.action === "Accepted" || dialog.action === "Submitted for sign-off" || dialog.action === "Evidence requested" ? DEFAULT_NOTES[c.id] ?? "" : ""}
          onConfirm={(note, item) => act(dialog.action, note, item)}
          onClose={() => setDialog(null)}
        />
      )}
    </>
  );
}

export type CaseViewModel = NonNullable<ReturnType<typeof useCaseView>>;
