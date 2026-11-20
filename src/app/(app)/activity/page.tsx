"use client";

import { ActivityLog } from "@the-kaizen-labs/taproot/uds";
import Link from "next/link";

import { Page, PageBody, PageHeader } from "@/components/shell/page";
import { useDemo } from "@/demo/store";

/** Everything any persona did in this browser, newest first: the audit trail government buyers ask for. */
export default function ActivityPage() {
  const audit = useDemo((state) => state.data.audit);
  return (
    <Page>
      <PageHeader title="Activity" />
      <PageBody>
        <ActivityLog
          entries={audit.map((event) => ({
            id: event.id,
            action: event.action,
            actor: { name: event.actor },
            createdAt: event.at,
            metadata: { target: event.target, detail: event.detail },
          }))}
          heading={false}
          renderAction={(entry) => ({
            label: (
              <>
                <span className="font-medium">{entry.actor?.name}</span> {entry.action.toLowerCase()}{" "}
                {/^(SR|EX|GR)-\d+$/.test(String(entry.metadata?.target ?? "")) ? (
                  <Link className="underline underline-offset-2 hover:no-underline" href={`/case?id=${String(entry.metadata?.target)}`}>
                    {String(entry.metadata?.target)}
                  </Link>
                ) : (
                  String(entry.metadata?.target ?? "")
                )}
                {entry.metadata?.detail ? (
                  <span className="mt-1 block text-sm text-on-surface-primary-subtle">“{String(entry.metadata.detail)}”</span>
                ) : null}
              </>
            ),
          })}
        />
      </PageBody>
    </Page>
  );
}
