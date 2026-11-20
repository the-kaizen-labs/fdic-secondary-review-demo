"use client";

import { Button } from "@the-kaizen-labs/taproot/uds";
import { Check, Undo2 } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";

import { DetailColumns, DetailPane } from "@/components/detail/detail-columns";
import { DetailNotFound } from "@/components/detail/detail-state";
import { DetailRow, DetailSection, Page, PageBody, PageHeader } from "@/components/shell/page";
import { StatusBadge } from "@/components/status/status-badge";
import { useDemo, usePersona } from "@/demo/store";

/**
 * Reference detail page with a decision. The approver persona sees Approve and Return; each changes the record's
 * status and writes an audit event, which is the pattern for any state change in a scenario.
 */
export function RecordDetail({ id }: { id: string }) {
  const persona = usePersona();
  const record = useDemo((state) => state.data.records.find((item) => item.id === id));
  const allEvents = useDemo((state) => state.data.audit);
  const audit = useMemo(() => allEvents.filter((event) => event.target === record?.title), [allEvents, record?.title]);
  const update = useDemo((state) => state.update);
  const log = useDemo((state) => state.log);

  function decide(status: string, action: string) {
    if (!record) return;
    update((data) => ({
      ...data,
      records: data.records.map((item) =>
        item.id === id ? { ...item, status, updatedAt: new Date().toISOString() } : item,
      ),
    }));
    log({ action, target: record.title });
  }

  if (!record) {
    return (
      <Page>
        <PageHeader title="Record" leaf="Not found" />
        <PageBody>
          <DetailNotFound
            title="Record not found"
            description="Reset the demo data from the account menu to restore the seeded records."
            back={
              <Button variant="secondary" nativeButton={false} render={<Link href="/records" />}>
                Back to records
              </Button>
            }
          />
        </PageBody>
      </Page>
    );
  }

  const canDecide = persona.id === "approver" && record.status === "Needs review";
  return (
    <Page>
      <PageHeader
        title={record.title}
        leaf={record.title}
        actions={
          canDecide ? (
            <div className="flex gap-2">
              <Button variant="secondary" size="sm" onClick={() => decide("Returned", "Returned")}>
                <Undo2 className="size-4" />
                Return
              </Button>
              <Button variant="primary" size="sm" onClick={() => decide("Approved", "Approved")}>
                <Check className="size-4" />
                Approve
              </Button>
            </div>
          ) : undefined
        }
      />
      <PageBody>
        <DetailColumns>
          <DetailPane>
            <DetailSection title="Details">
              <DetailRow label="Status">
                <StatusBadge status={record.status} />
              </DetailRow>
              <DetailRow label="Owner">{record.owner}</DetailRow>
              <DetailRow label="Updated">{new Date(record.updatedAt).toLocaleString()}</DetailRow>
              <DetailRow label="Summary">{record.summary || "No summary"}</DetailRow>
            </DetailSection>
          </DetailPane>
          <DetailPane>
            <DetailSection title="History">
              {audit.length === 0 ? (
                <DetailRow label="Events">None yet</DetailRow>
              ) : (
                audit.map((event) => (
                  <DetailRow key={event.id} label={new Date(event.at).toLocaleDateString()}>
                    {event.action} by {event.actor}
                  </DetailRow>
                ))
              )}
            </DetailSection>
          </DetailPane>
        </DetailColumns>
      </PageBody>
    </Page>
  );
}
