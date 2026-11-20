"use client";

import { Badge, Button, InlineMessage } from "@the-kaizen-labs/taproot/uds";
import { useMemo } from "react";

import { DetailColumns, DetailPane } from "@/components/detail/detail-columns";
import { DetailRow, DetailSection } from "@/components/shell/page";
import { TabbedPage } from "@/components/shell/tabbed-page";
import { POLICY_VERSIONS, route, type Destination } from "@/engine/policy";
import { generatedGroups } from "@/demo/population";
import { usePersona } from "@/demo/store";
import { formatCents, formatDateTime } from "@/lib/format";

const DEST: Destination[] = ["Sample and clear", "Specialist", "Supervisor", "Counsel"];

export default function PolicyPage() {
  const persona = usePersona();
  const effect = useMemo(() => {
    const groups = generatedGroups();
    return POLICY_VERSIONS.map((v) => {
      const counts = Object.fromEntries(DEST.map((d) => [d, 0])) as Record<Destination, number>;
      for (const g of groups) counts[route(g.policyInput, v).destination]++;
      return { v, counts };
    });
  }, []);
  const [current, prior] = POLICY_VERSIONS;

  const versionView = (i: number) => {
    const { v, counts } = effect[i]!;
    return (
      <DetailColumns className="py-6">
        <DetailPane>
          <DetailSection title={`Thresholds · ${v.id}`}>
            <DetailRow label="Effective">{formatDateTime(v.effective)}</DetailRow>
            <DetailRow label="Changed by">{v.changedBy}</DetailRow>
            <DetailRow label="Note">{v.note}</DetailRow>
            <DetailRow label="Supervisor sign-off">Primary difference of {formatCents(v.thresholds.supervisorVariance)} or more, any proposed depositor merge</DetailRow>
            <DetailRow label="Supervisor (pending)">Pending groups of {formatCents(v.thresholds.supervisorPending)} or more</DetailRow>
            <DetailRow label="Specialist review">Group balance above {formatCents(v.thresholds.elevatedBalance)}; any join gap, near-name, validator failure, abstention or agent–engine disagreement</DetailRow>
            <DetailRow label="Counsel">Instrument needs legal interpretation (deceased beneficiary per stirpes, POD naming a trust)</DetailRow>
            <DetailRow label="Quality sample">{Math.round(v.thresholds.sampleRate * 100)}% of routine groups go to a specialist before clearing</DetailRow>
          </DetailSection>
        </DetailPane>
        <DetailPane>
          <DetailSection title="Effect on the generated population (36,712 groups)">
            {DEST.map((d) => (
              <DetailRow key={d} label={d}>
                <span className="tabular-nums">{counts[d].toLocaleString()}</span>
                {i === 0 && (
                  <Badge variant="neutral" className="ml-2">
                    {counts[d] - effect[1]!.counts[d] >= 0 ? "+" : ""}
                    {(counts[d] - effect[1]!.counts[d]).toLocaleString()} vs {prior!.id}
                  </Badge>
                )}
              </DetailRow>
            ))}
          </DetailSection>
        </DetailPane>
      </DetailColumns>
    );
  };

  return (
    <TabbedPage
      title="Routing policy"
      description="Versioned risk thresholds that decide where each owner group goes. Routing only: coverage arithmetic never lives here."
      actions={
        <Button size="sm" variant="secondary" disabled title="Editing needs the supervisor role and the server build">
          {persona.id === "supervisor" ? "Draft new version" : "Supervisor role required to edit"}
        </Button>
      }
      tabs={[
        { value: "current", label: `Current · ${current!.id}`, layout: "stacked", content: versionView(0) },
        { value: "prior", label: `Prior · ${prior!.id}`, layout: "stacked", content: versionView(1) },
        {
          value: "about",
          label: "How routing works",
          layout: "stacked",
          content: (
            <div className="max-w-[768px] space-y-4 py-6 text-sm">
              <InlineMessage variant="neutral">
                Threshold values are illustrative and are set with FDIC. Every change is versioned, attributed and audited;
                every reviewer action records the policy version it was made under.
              </InlineMessage>
              <p>
                Each owner group gets a set of triggers from the deterministic engine, the data checks and, in Replay mode, the
                agents&apos; validator results. The most demanding destination wins: Counsel, then Supervisor, then Specialist,
                then Sample and clear. Agents explain the decision; they do not make it.
              </p>
            </div>
          ),
        },
      ]}
    />
  );
}
