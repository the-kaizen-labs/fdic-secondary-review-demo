"use client";

import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { MouseEvent } from "react";

import { backTarget, previousEntryUrl } from "@/lib/back-target";
import type { PhoneNav } from "@/lib/navigation";

/** A phone's way up: "‹ Parent", landing on the breadcrumb parent through the browser's Back when it came from there. */
function PhoneBack({ href, label }: { href: string; label: string }) {
  const router = useRouter();
  const onClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const target = backTarget(window.location.href, previousEntryUrl(), href);
    if (target === "replace") return;
    event.preventDefault();
    if (target === "history") router.back();
    else router.push(href);
  };
  return (
    <Link
      href={href}
      replace
      aria-label={`Back to ${label}`}
      onClick={onClick}
      className="-ml-1 flex min-h-10 min-w-0 items-center gap-0.5 text-sm text-on-surface-primary-default"
    >
      <ChevronLeft aria-hidden="true" className="size-5 shrink-0" />
      <span className="truncate">{label}</span>
    </Link>
  );
}

/** Below md the trail is replaced by "‹ Parent", or the page's own name at the top level. */
export function PhoneTrail({ nav }: { nav: PhoneNav | null }) {
  if (!nav) return null;
  return (
    <div className="flex min-w-0 flex-1 items-center md:hidden">
      {nav.kind === "back" ? (
        <PhoneBack href={nav.href} label={nav.label} />
      ) : (
        <span className="truncate text-sm text-on-surface-primary-default">{nav.label}</span>
      )}
    </div>
  );
}
