"use client";

import { Badge } from "@the-kaizen-labs/taproot/uds";

import { Page, PageBody, PageHeader } from "@/components/shell/page";
import { integrations } from "@/demo/fixtures";
import type { Integration } from "@/demo/types";

const LABEL: Record<Integration["status"], string> = {
  mocked: "Mocked",
  canned: "Canned AI response",
  live: "Live",
};

/** Says plainly which outside systems are simulated. Open it when the customer asks what is real. */
export default function IntegrationsPage() {
  return (
    <Page>
      <PageHeader
        title="Integrations"
        description="What this prototype connects to. Nothing marked Mocked is called; its data is synthetic."
      />
      <PageBody>
        <ul className="divide-y divide-stroke-default rounded-lg border border-stroke-default">
          {integrations.map((integration) => (
            <li key={integration.id} className="flex flex-col gap-1 px-4 py-4 sm:flex-row sm:items-start sm:gap-6">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{integration.name}</p>
                <p className="text-sm text-on-surface-primary-subtle">
                  {integration.owner} · {integration.purpose}
                </p>
                {integration.note && <p className="mt-1 text-sm">{integration.note}</p>}
              </div>
              <Badge variant={integration.status === "live" ? "success" : "neutral"}>
                {LABEL[integration.status]}
              </Badge>
            </li>
          ))}
        </ul>
      </PageBody>
    </Page>
  );
}
