"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@the-kaizen-labs/taproot/uds";
import Link from "next/link";

import { Page, PageBody, PageHeader } from "@/components/shell/page";
import { StatusBadge } from "@/components/status/status-badge";
import { searchGroups } from "@/demo/search";
import { useDemo, usePersona } from "@/demo/store";

/** Starter landing screen: a count per entity and the latest activity. Replace with the persona's real starting view. */
export default function DashboardPage() {
  const persona = usePersona();
  const data = useDemo((state) => state.data);
  return (
    <Page>
      <PageHeader title={`Good morning, ${persona.name.split(" ")[0]}`} />
      <PageBody>
        <div className="grid gap-4 md:grid-cols-3">
          {searchGroups.map((group) => (
            <Card key={group.heading}>
              <CardHeader>
                <CardTitle className="text-sm font-medium text-on-surface-primary-subtle">{group.heading}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-semibold tabular-nums">{group.items(data).length}</p>
              </CardContent>
            </Card>
          ))}
        </div>
        <section className="mt-8 space-y-3">
          <h2 className="text-base font-semibold">Recent activity</h2>
          <ul className="divide-y divide-stroke-default rounded-lg border border-stroke-default">
            {data.audit.slice(0, 5).map((event) => (
              <li key={event.id} className="flex items-center gap-3 px-4 py-3 text-sm">
                <StatusBadge status={event.action} />
                <span className="min-w-0 flex-1 truncate">
                  {event.actor} · {event.target}
                </span>
                <time className="text-on-surface-primary-subtle tabular-nums">
                  {new Date(event.at).toLocaleDateString()}
                </time>
              </li>
            ))}
          </ul>
          <Link href="/activity" className="text-sm underline underline-offset-2 hover:no-underline">
            All activity
          </Link>
        </section>
      </PageBody>
    </Page>
  );
}
