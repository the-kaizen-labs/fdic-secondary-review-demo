import { Activity, Bot, Gauge, History, ListChecks, PlugZap, Scale, type LucideIcon } from "lucide-react";
// build-prototype:nav-imports

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Persona ids that see this page. Omit to show it to everyone. */
  personas?: string[];
};

/** The sidebar, the command palette's pages and the breadcrumbs all read this list. Add every new page here. */
export const navigation: NavItem[] = [
  { href: "/overview", label: "Closing overview", icon: Gauge },
  { href: "/review-run", label: "Agent review run", icon: Bot },
  { href: "/queue", label: "Work queue", icon: ListChecks },
  { href: "/case", label: "Work queue", icon: ListChecks, personas: ["__hidden__"] },
  { href: "/policy", label: "Routing policy", icon: Scale },
  { href: "/runs", label: "Run monitor", icon: Activity },
  // build-prototype:nav-items
  { href: "/activity", label: "Activity", icon: History },
  { href: "/integrations", label: "Integrations", icon: PlugZap },
];

/** The pages a persona sees in the sidebar and the command palette. */
export function navigationFor(personaId: string, items: NavItem[] = navigation): NavItem[] {
  return items.filter((item) => !item.personas || item.personas.includes(personaId));
}

/** The most specific item whose href is the pathname or a parent of it. */
export function activeNavItem(pathname: string, items: NavItem[] = navigation): NavItem | undefined {
  return items
    .filter((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0];
}

export type Crumb = { label: string; href?: string };

/**
 * Breadcrumbs for the top bar: the section from the navigation, then an optional leaf (the record's name). The
 * section links back to its list on detail pages and is plain text on the list itself.
 */
export function breadcrumbTrail(pathname: string, leaf?: string, items: NavItem[] = navigation): Crumb[] {
  const section = activeNavItem(pathname, items);
  const crumbs: Crumb[] = [];
  if (section)
    crumbs.push({ label: section.label, href: pathname === section.href && !leaf ? undefined : section.href });
  if (leaf) crumbs.push({ label: leaf });
  return crumbs;
}

export type PhoneNav = { kind: "back"; href: string; label: string } | { kind: "title"; label: string };

/** What a phone's top bar shows instead of the trail: "‹ Parent" below the top level, the page's own name at it. */
export function phoneNav(trail: Crumb[]): PhoneNav | null {
  const back = trail.findLast((crumb, index) => crumb.href && index < trail.length - 1);
  if (back?.href) return { kind: "back", href: back.href, label: back.label };
  const current = trail.at(-1);
  if (!current) return null;
  return { kind: "title", label: current.label };
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join("");
}
