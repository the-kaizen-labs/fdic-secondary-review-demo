"use client";

import {
  Badge,
  AppShell,
  Button,
  Kbd,
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarTrigger,
  Toaster,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  useSidebar,
} from "@the-kaizen-labs/taproot/uds";
import { PanelLeftIcon, Search } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type MouseEvent, type ReactNode, type RefObject } from "react";

import { PersonaMenu } from "@/components/demo/persona-menu";
import { demo } from "@/demo/config";
import { usePersona } from "@/demo/store";
import { navigationFor, type NavItem } from "@/lib/navigation";

import { CommandPalette } from "./command-palette";
import { GuideSwitch } from "@/components/guide/guide-switch";

import { ResetDemoButton } from "./reset-demo";
import { RunModeSwitch } from "./run-mode";
import { TopBarSlot, TopBarSlotsProvider } from "./top-bar-slots";
import { WorkspaceHeaderContext } from "./workspace-header";

type SidebarControlRefs = {
  toggleRef: RefObject<HTMLButtonElement | null>;
  expandRef: RefObject<HTMLButtonElement | null>;
};

// Keep the 52px (h-13) bar height shared by the sidebar header and the top bar, and keep every top-bar control on
// the same midline.
export function AdminShell({ children }: { children: ReactNode }) {
  const persona = usePersona();
  const pages = navigationFor(persona.id);
  const brand = demo.appName;
  const toggleRef = useRef<HTMLButtonElement>(null);
  const expandRef = useRef<HTMLButtonElement>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [trail, setTrail] = useState<HTMLDivElement | null>(null);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key === "k") {
        event.preventDefault();
        setPaletteOpen((value) => !value);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <WorkspaceHeaderContext.Provider value={trail}>
      <TopBarSlotsProvider>
        <AppShell
          hideMobileHeader
          sidebar={<AppSidebar brand={brand} pages={pages} toggleRef={toggleRef} expandRef={expandRef} />}
        >
          <CloseMobileSidebarOnNavigate />
          <header
            data-slot="workspace-top-bar"
            className="flex h-13 shrink-0 items-center gap-2 border-b border-stroke-default bg-surface-primary px-4"
          >
            <SidebarToggle toggleRef={toggleRef} expandRef={expandRef} />
            <div
              ref={setTrail}
              className="flex h-8 min-w-0 flex-1 items-center overflow-hidden whitespace-nowrap leading-none [&_[data-slot=breadcrumb-list]]:flex-nowrap"
            />
            <TopBarSlot name="autosave" />
            <RunModeSwitch />
            <Badge variant="neutral" className="max-lg:hidden">
              {demo.tag}
            </Badge>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setPaletteOpen(true)}
              aria-label="Search pages ⌘ K"
              aria-keyshortcuts="Meta+K Control+K"
              className="w-60 max-w-full justify-start rounded-md font-normal max-md:size-8 max-md:min-w-0 max-md:justify-center max-md:px-0"
            >
              <Search aria-hidden="true" className="size-4" />
              <span className="max-md:hidden">Search pages</span>
              <Kbd aria-hidden="true" className="ml-auto max-md:hidden">
                ⌘ K
              </Kbd>
            </Button>
            <GuideSwitch />
            <ResetDemoButton />
            <PersonaMenu />
          </header>
          {children}
        </AppShell>
      </TopBarSlotsProvider>
      <Toaster offset={{ right: 16, bottom: 64 }} mobileOffset={{ right: 16, bottom: 64 }} />
      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} pages={pages} />
    </WorkspaceHeaderContext.Provider>
  );
}

/** The phone sidebar is a sheet over the page, so landing on a new page closes it. Mounted outside the sheet, which only renders while open. */
function CloseMobileSidebarOnNavigate() {
  const pathname = usePathname();
  const { setOpenMobile } = useSidebar();
  const closeRef = useRef(setOpenMobile);
  useEffect(() => {
    closeRef.current = setOpenMobile;
  });
  useEffect(() => {
    closeRef.current(false);
  }, [pathname]);
  return null;
}

/** Collapsing or expanding unmounts the clicked button; hand focus to its counterpart so keyboard users keep their place. */
function keepFocus(event: MouseEvent<HTMLButtonElement>, target: RefObject<HTMLButtonElement | null>) {
  if (event.currentTarget === document.activeElement) {
    requestAnimationFrame(() => target.current?.focus());
  }
}

function SidebarToggle({ toggleRef, expandRef }: SidebarControlRefs) {
  const { state, isMobile } = useSidebar();
  return isMobile || state === "expanded" ? (
    <SidebarTrigger
      ref={toggleRef}
      aria-label={isMobile ? "Open navigation" : "Toggle sidebar"}
      className="size-8 shrink-0"
      onClick={(event) => {
        if (!isMobile) keepFocus(event, expandRef);
      }}
    />
  ) : null;
}

function AppSidebar({ brand, pages, toggleRef, expandRef }: { brand: string; pages: NavItem[] } & SidebarControlRefs) {
  const pathname = usePathname();
  const { state, isMobile, toggleSidebar } = useSidebar();
  const iconOnly = !isMobile && state === "collapsed";
  return (
    <Sidebar variant="sidebar" collapsible="icon">
      <SidebarHeader className="h-13 flex-row items-center gap-1 border-b-2 border-[#c0ae6a] bg-[#003256] px-2 py-0 text-[#fff]">
        <Link
          href="/overview"
          aria-label={brand}
          className="flex min-w-0 flex-1 flex-col px-2 leading-tight group-data-[collapsible=icon]:hidden"
        >
          <span className="truncate text-xs font-semibold text-[#fff]">{brand}</span>
          <span className="truncate text-xs text-[#cfdfe9]">{demo.subtitle}</span>
        </Link>
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                variant="tertiary"
                size="icon"
                className="hidden size-8 shrink-0 text-[#fff] hover:bg-[#ffffff1a] hover:text-[#fff] group-data-[collapsible=icon]:inline-flex"
                ref={expandRef}
                aria-label="Expand navigation"
                onClick={(event) => {
                  keepFocus(event, toggleRef);
                  toggleSidebar();
                }}
              >
                <PanelLeftIcon className="size-4" />
              </Button>
            }
          />
          <TooltipContent side="right">Expand navigation</TooltipContent>
        </Tooltip>
      </SidebarHeader>
      <nav aria-label="Main navigation" className="flex min-h-0 flex-1 flex-col">
        <SidebarContent>
          <SidebarGroup>
            <SidebarMenu>
              {pages.map((item) => (
                <SidebarMenuItem key={item.href}>
                  <SidebarMenuButton
                    asChild
                    isActive={pathname === item.href || pathname.startsWith(`${item.href}/`)}
                    tooltip={iconOnly ? item.label : undefined}
                  >
                    <Link href={item.href}>
                      <item.icon className="size-4" aria-hidden="true" />
                      <span>{item.label}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroup>
        </SidebarContent>
      </nav>
    </Sidebar>
  );
}
