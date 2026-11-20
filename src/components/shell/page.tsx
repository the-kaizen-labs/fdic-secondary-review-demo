"use client";

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
  InlineRow,
  InlineSection,
  PageContent,
  PageHeader as UDSPageHeader,
  PageLayout,
  PageScrollArea,
} from "@the-kaizen-labs/taproot/uds";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useContext, type ComponentProps, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { breadcrumbTrail, phoneNav } from "@/lib/navigation";

import { PhoneTrail } from "./phone-back";
import { WorkspaceHeaderContext } from "./workspace-header";

export function Page({ children, ...props }: { children?: ReactNode; className?: string }) {
  return (
    <PageLayout {...props} mode="frame" headerBehavior="pinned">
      <PageScrollArea>{children}</PageScrollArea>
    </PageLayout>
  );
}

/**
 * The page title block. Breadcrumbs come from `navigation` (plus `leaf`, usually the record name) and render in the
 * top bar, aligned with the account menu, rather than above the title.
 */
export function PageHeader({
  description,
  leaf,
  ...props
}: ComponentProps<typeof UDSPageHeader> & { description?: string; leaf?: string }) {
  const pathname = usePathname();
  const slot = useContext(WorkspaceHeaderContext);
  const crumbs = breadcrumbTrail(pathname, leaf);
  const breadcrumbs = props.breadcrumbs ?? (
    <Breadcrumb className={slot ? "max-md:hidden" : undefined}>
      <BreadcrumbList>
        {crumbs.map((crumb, index) => (
          <span key={`${crumb.label}-${index}`} className="contents">
            {index > 0 && <BreadcrumbSeparator />}
            <BreadcrumbItem>
              {crumb.href ? (
                <BreadcrumbLink render={<Link href={crumb.href} />}>{crumb.label}</BreadcrumbLink>
              ) : (
                <BreadcrumbPage>{crumb.label}</BreadcrumbPage>
              )}
            </BreadcrumbItem>
          </span>
        ))}
      </BreadcrumbList>
    </Breadcrumb>
  );
  return (
    <>
      {slot &&
        createPortal(
          <>
            {!props.breadcrumbs && <PhoneTrail nav={phoneNav(crumbs)} />}
            {breadcrumbs}
          </>,
          slot,
        )}
      <UDSPageHeader
        {...props}
        className={
          slot
            ? `[&_[data-slot=page-breadcrumbs]]:hidden [&_[data-slot=page-header-primary-content]>div:last-child]:mt-0 ${props.className ?? ""}`
            : props.className
        }
        breadcrumbs={slot ? undefined : breadcrumbs}
        intro={description ?? props.intro}
      />
    </>
  );
}

export function PageBody(props: ComponentProps<typeof PageContent>) {
  return <PageContent {...props} />;
}

export function DetailSection({
  title,
  children,
  actions,
  className,
}: {
  title: ReactNode;
  children: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <InlineSection className={className}>
      <InlineSection.Header>
        <InlineSection.Title>{title}</InlineSection.Title>
        {actions && <InlineSection.Action>{actions}</InlineSection.Action>}
      </InlineSection.Header>
      <InlineSection.Content>{children}</InlineSection.Content>
    </InlineSection>
  );
}

export function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <InlineRow className="sm:grid-cols-[12.5rem_minmax(0,1fr)_auto]">
      <InlineRow.Label align="center" className="whitespace-nowrap">
        {label}
      </InlineRow.Label>
      <InlineRow.Value>
        <div className="min-w-0 break-words py-1.5 text-sm">{children}</div>
      </InlineRow.Value>
    </InlineRow>
  );
}
