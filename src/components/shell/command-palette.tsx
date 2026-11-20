"use client";

import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  Kbd,
} from "@the-kaizen-labs/taproot/uds";
import { CornerDownLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { searchGroups } from "@/demo/search";
import { useDemo } from "@/demo/store";
import type { NavItem } from "@/lib/navigation";

const MIN_QUERY_LENGTH = 2;

function matches(text: string, query: string): boolean {
  return text.toLowerCase().includes(query.trim().toLowerCase());
}

/** ⌘K search over pages and every group in `src/demo/search.ts`. */
export function CommandPalette({
  open,
  onOpenChange,
  pages,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pages: NavItem[];
}) {
  const router = useRouter();
  const data = useDemo((state) => state.data);
  const [query, setQuery] = useState("");
  const trimmed = query.trim();
  const visiblePages = useMemo(() => pages.filter((page) => matches(page.label, trimmed)), [pages, trimmed]);
  const groups = useMemo(
    () =>
      trimmed.length >= MIN_QUERY_LENGTH
        ? searchGroups
            .map((group) => ({
              group,
              results: group
                .items(data)
                .filter((item) => matches(`${item.id} ${item.title} ${item.subtitle ?? ""}`, trimmed))
                .slice(0, 8),
            }))
            .filter(({ results }) => results.length > 0)
        : [],
    [data, trimmed],
  );

  function go(href: string) {
    onOpenChange(false);
    setQuery("");
    router.push(href);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) setQuery("");
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="top-[12vh] max-w-[880px] translate-y-0 gap-0 overflow-hidden rounded-lg p-0"
      >
        <DialogTitle className="sr-only">Search pages</DialogTitle>
        <DialogDescription className="sr-only">Find and open a page or record.</DialogDescription>
        <Command
          loop
          shouldFilter={false}
          className="rounded-none [&_[data-slot=command-input-wrapper]]:border-stroke-default! [&_[data-slot=command-input-wrapper]]:ring-0!"
        >
          <CommandInput placeholder="Search pages and records…" value={query} onValueChange={setQuery} />
          <CommandList className="max-h-[min(440px,60vh)]">
            <CommandEmpty>No results found.</CommandEmpty>
            {visiblePages.length > 0 && (
              <CommandGroup heading="Pages">
                {visiblePages.map((page) => (
                  <CommandItem key={page.href} value={`page:${page.href}`} onSelect={() => go(page.href)}>
                    <page.icon className="size-4" aria-hidden="true" />
                    {page.label}
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
            {groups.map(({ group, results }) => (
              <CommandGroup key={group.heading} heading={group.heading}>
                {results.map((item) => (
                  <CommandItem key={item.href} value={`${group.heading}:${item.id}`} onSelect={() => go(item.href)}>
                    <group.icon className="size-4" aria-hidden="true" />
                    <span className="truncate">{item.title}</span>
                    {item.subtitle && (
                      <span className="ml-auto truncate text-xs text-on-surface-primary-subtle">{item.subtitle}</span>
                    )}
                  </CommandItem>
                ))}
              </CommandGroup>
            ))}
          </CommandList>
          <div className="flex items-center gap-4 border-t border-stroke-default px-3 py-2 text-xs text-on-surface-primary-subtle">
            <span>
              <Kbd>↑ ↓</Kbd> to navigate
            </span>
            <span>
              <CornerDownLeft className="inline size-3" aria-hidden="true" /> to open
            </span>
            <span className="ml-auto">
              <Kbd>Esc</Kbd> to close
            </span>
          </div>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
