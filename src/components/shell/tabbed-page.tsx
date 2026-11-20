"use client";

import {
  PageContent,
  PageLayout,
  PageScrollArea,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@the-kaizen-labs/taproot/uds";
import { useState, type ComponentProps, type ReactNode } from "react";

import { PageHeader } from "./page";

export type PageTab = {
  /** Stable, unique value used by the tab controls. */
  value: string;
  label: ReactNode;
  /** `table` puts a full-page DataTable flush under the tab strip, edge to edge. */
  layout: "inline" | "stacked" | "table";
  /** Content only: TabbedPage supplies the header, scroll area and PageContent. */
  content: ReactNode;
};

type TabbedPageProps = Omit<ComponentProps<typeof PageHeader>, "navigation"> & {
  tabs: readonly [PageTab, ...PageTab[]];
  defaultTab?: string;
  /** Control the active tab, e.g. to open a tab from a button elsewhere on the page. */
  value?: string;
  onValueChange?: (value: string) => void;
};

/**
 * A page whose views are tabs. The line tabs sit on the page header, in its `navigation` slot, and each tab picks
 * its content layout. One tab is not a tab strip: use Page and PageHeader instead.
 */
export function TabbedPage({ tabs, defaultTab, value, onValueChange, ...header }: TabbedPageProps) {
  const [ownValue, setOwnValue] = useState(defaultTab ?? tabs[0].value);
  const current = value ?? ownValue;
  const active = tabs.find((tab) => tab.value === current) ?? tabs[0];

  function select(next: string) {
    setOwnValue(next);
    onValueChange?.(next);
  }

  return (
    <PageLayout mode="frame" headerBehavior="pinned">
      <Tabs
        value={active.value}
        onValueChange={(next) => select(String(next))}
        className="min-h-0 w-full min-w-0 flex-1 gap-0 overflow-hidden"
      >
        <PageScrollArea>
          <PageHeader
            {...header}
            className={`pb-0 ${header.className ?? ""}`}
            navigation={
              <TabsList variant="line">
                {tabs.map((tab) => (
                  <TabsTrigger key={tab.value} value={tab.value}>
                    {tab.label}
                  </TabsTrigger>
                ))}
              </TabsList>
            }
          />
          <PageContent layout={active.layout}>
            {tabs.map((tab) => (
              <TabsContent
                key={tab.value}
                value={tab.value}
                className={
                  tab.layout === "table" ? "flex h-full min-h-0 w-full max-w-none flex-col" : "flex w-full flex-col"
                }
              >
                {tab.content}
              </TabsContent>
            ))}
          </PageContent>
        </PageScrollArea>
      </Tabs>
    </PageLayout>
  );
}
