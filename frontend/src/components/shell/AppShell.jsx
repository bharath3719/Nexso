/**
 * AppShell — the portal frame for the new design system (Tailwind + shadcn).
 * ───────────────────────────────────────────────────────────────────────────
 * Collapsible sidebar (icons + tooltips when collapsed, a slide-over sheet on
 * phones) plus a slim sticky top bar. Each portal layout just supplies its nav
 * config. See SecretaryLayout.jsx.
 *
 * The `nx-ui` class is applied to the sidebar and the top bar only, NOT to the
 * content area. Unmigrated Fluent pages still render in <main>, and the scoped
 * reset in styles/tailwind.css must not reach them. A migrated page puts
 * `nx-ui` on its own root element.
 *
 * Props
 *   navGroups  [{ label?, items: [{ title, path, icon, hidden?, badge?, badgeLabel? }] }]
 *              `hidden` items aren't drawn but still name the page in the top bar
 *              (e.g. a profile page reached from the footer menu).
 *              `badge` (a number) draws a count pill, or a dot when the sidebar
 *              is collapsed to icons; nothing is drawn while it is 0.
 *              `badgeLabel` is the screen-reader wording, e.g. "3 new".
 *   rootPath   the portal's home path. Matched exactly, every other item by prefix.
 *   context    { title, subtitle, icon } shown at the top of the sidebar
 *   user       { name, role } shown in the sidebar footer
 *   profilePath  optional; adds "My profile" to the footer menu
 *   onLogout   adds "Sign out" to the footer menu
 *   actions    ReactNode rendered at the right of the top bar
 *   pageTitle  optional; overrides the top-bar title taken from the active nav
 *              item (e.g. a gate screen shown whatever the URL is)
 */

import * as React from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ChevronRight, ChevronsUpDown, LogOut, UserRound } from "lucide-react";
import { cn } from "cn";

import logo from "@/assets/logo.png";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Separator } from "@/components/ui/separator";

// shadcn's SidebarProvider persists open/closed in this cookie but only reads it
// server-side (Next.js). This is a client-only app, so read it here.
function readSidebarCookie() {
  if (typeof document === "undefined") return true;
  const m = document.cookie.match(/(?:^|;\s*)sidebar_state=(true|false)/);
  return m ? m[1] === "true" : true;
}

function useActiveItem(navGroups, rootPath) {
  const { pathname } = useLocation();
  return React.useMemo(() => {
    const items = navGroups.flatMap((g) => g.items);
    return items.find((i) => (i.path === rootPath ? pathname === rootPath : pathname.startsWith(i.path))) ?? null;
  }, [navGroups, rootPath, pathname]);
}

function initials(name) {
  return String(name || "?")
    .split(/[\s._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("") || "?";
}

// ── Brand ───────────────────────────────────────────────────────────────────

function BrandLogo({ to }) {
  // One image for both states: when collapsed, the 2rem-wide window crops the
  // wordmark down to just the yellow mark at its left edge.
  return (
    <Link
      to={to}
      aria-label="Nexso home"
      className="flex h-9 items-center overflow-hidden rounded-md px-1 outline-hidden focus-visible:ring-2 focus-visible:ring-sidebar-ring group-data-[collapsible=icon]:w-8 group-data-[collapsible=icon]:px-0"
    >
      <img src={logo} alt="Nexso" className="h-8 w-auto max-w-none" />
    </Link>
  );
}

function ContextCard({ title, subtitle, icon: Icon }) {
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <div className="flex items-center gap-3 rounded-lg border border-sidebar-border bg-muted/60 p-2 group-data-[collapsible=icon]:border-0 group-data-[collapsible=icon]:bg-transparent group-data-[collapsible=icon]:p-0">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-brand-navy text-brand-yellow">
            {Icon && <Icon className="size-4" aria-hidden="true" />}
          </span>
          <div className="grid min-w-0 flex-1 leading-tight group-data-[collapsible=icon]:hidden">
            <span className="truncate text-sm font-semibold text-foreground">{title}</span>
            {subtitle && <span className="truncate text-xs text-muted-foreground">{subtitle}</span>}
          </div>
        </div>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}

// ── Navigation ──────────────────────────────────────────────────────────────

const NAV_ITEM_CLASS = cn(
  "h-9 gap-3 rounded-lg px-2.5 font-medium text-sidebar-foreground [&>svg]:size-[18px]",
  "data-[active=true]:bg-brand-navy data-[active=true]:text-white data-[active=true]:shadow-sm",
  "data-[active=true]:hover:bg-brand-navy data-[active=true]:hover:text-white",
  "data-[active=true]:[&>svg]:text-brand-yellow",
  // Collapsed, the 18px icon is wider than the button's 16px content box and the
  // (zero-width) label still takes the gap, so the icon drifts right. Centre it;
  // the label stays rendered so the link keeps its accessible name.
  "group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:gap-0",
);

// Count pill beside a nav item: red for attention, yellow on the navy active row.
// The peer-* overrides replace shadcn's own badge colours, which would put a
// navy number on the navy active row.
const NAV_BADGE_CLASS = cn(
  "right-2 rounded-full bg-rose-500 px-1.5 text-[11px] font-semibold text-white",
  "peer-data-[size=default]/menu-button:top-2",
  "peer-hover/menu-button:text-white",
  "peer-data-[active=true]/menu-button:bg-brand-yellow peer-data-[active=true]/menu-button:text-brand-navy",
);

function NavGroups({ navGroups, activeItem }) {
  const { isMobile, setOpenMobile } = useSidebar();
  const closeOnMobile = () => { if (isMobile) setOpenMobile(false); };

  const groups = navGroups
    .map((g) => ({ ...g, items: g.items.filter((i) => !i.hidden) }))
    .filter((g) => g.items.length > 0);

  return groups.map((group, gi) => (
    <SidebarGroup key={group.label || gi} className="py-1.5">
      {group.label && (
        <SidebarGroupLabel className="text-[11px] font-semibold tracking-wider text-muted-foreground/80 uppercase">
          {group.label}
        </SidebarGroupLabel>
      )}
      <SidebarMenu className="gap-0.5">
        {group.items.map((item) => {
          const badge = item.badge > 0 ? item.badge : 0;
          const badgeLabel = badge ? item.badgeLabel || `${badge} new` : "";
          return (
            <SidebarMenuItem key={item.path}>
              <SidebarMenuButton
                asChild
                isActive={activeItem?.path === item.path}
                tooltip={badge ? `${item.title} (${badgeLabel})` : item.title}
                className={cn(NAV_ITEM_CLASS, badge && "pr-10")}
              >
                <Link to={item.path} onClick={closeOnMobile}>
                  <item.icon aria-hidden="true" />
                  <span>
                    {item.title}
                    {badge > 0 && <span className="sr-only">, {badgeLabel}</span>}
                  </span>
                </Link>
              </SidebarMenuButton>
              {badge > 0 && (
                <>
                  <SidebarMenuBadge aria-hidden="true" className={NAV_BADGE_CLASS}>
                    {badge > 99 ? "99+" : badge}
                  </SidebarMenuBadge>
                  {/* Collapsed to icons, the count pill is hidden; a dot stands in. */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1 right-1 hidden size-2 rounded-full bg-rose-500 ring-2 ring-sidebar group-data-[collapsible=icon]:block"
                  />
                </>
              )}
            </SidebarMenuItem>
          );
        })}
      </SidebarMenu>
    </SidebarGroup>
  ));
}

function UserMenu({ user, profilePath, onLogout }) {
  const { isMobile } = useSidebar();
  const navigate = useNavigate();
  if (!user && !onLogout) return null;

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              size="lg"
              className="rounded-lg data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
            >
              <Avatar className="size-8 rounded-lg">
                <AvatarFallback className="rounded-lg bg-brand-yellow text-xs font-semibold text-brand-navy">
                  {initials(user?.name)}
                </AvatarFallback>
              </Avatar>
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-semibold text-foreground">{user?.name || "Account"}</span>
                {user?.role && <span className="truncate text-xs text-muted-foreground">{user.role}</span>}
              </div>
              <ChevronsUpDown className="ml-auto size-4 text-muted-foreground" aria-hidden="true" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="min-w-56 rounded-lg"
            side={isMobile ? "top" : "right"}
            align="end"
            sideOffset={8}
          >
            <DropdownMenuLabel className="font-normal">
              <div className="grid text-sm leading-tight">
                <span className="truncate font-semibold">{user?.name || "Account"}</span>
                {user?.role && <span className="truncate text-xs text-muted-foreground">{user.role}</span>}
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            {profilePath && (
              <DropdownMenuItem onSelect={() => navigate(profilePath)}>
                <UserRound aria-hidden="true" />
                My profile
              </DropdownMenuItem>
            )}
            {onLogout && (
              <DropdownMenuItem variant="destructive" onSelect={onLogout}>
                <LogOut aria-hidden="true" />
                Sign out
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}

// ── Top bar ─────────────────────────────────────────────────────────────────

function TopBar({ contextTitle, pageTitle, actions }) {
  return (
    <header className="nx-ui sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 border-b bg-background/85 px-4 backdrop-blur-md md:px-6">
      <SidebarTrigger className="-ml-1.5 size-8 text-muted-foreground hover:text-foreground" />
      <Separator orientation="vertical" className="mr-1 data-[orientation=vertical]:h-4" />
      <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-sm">
        {contextTitle && (
          <>
            <span className="hidden truncate text-muted-foreground sm:inline">{contextTitle}</span>
            <ChevronRight className="hidden size-3.5 shrink-0 text-muted-foreground/60 sm:block" aria-hidden="true" />
          </>
        )}
        <span className="truncate font-medium text-foreground">{pageTitle}</span>
      </nav>
      {actions && <div className="ml-auto flex items-center gap-2">{actions}</div>}
    </header>
  );
}

// ── Shell ───────────────────────────────────────────────────────────────────

export function AppShell({ navGroups, rootPath, context, user, profilePath, onLogout, actions, pageTitle, children }) {
  const [defaultOpen] = React.useState(readSidebarCookie);
  const activeItem = useActiveItem(navGroups, rootPath);

  return (
    <SidebarProvider defaultOpen={defaultOpen}>
      <Sidebar collapsible="icon" className="nx-ui">
        <SidebarHeader className="gap-3 px-3 pt-4 pb-2 group-data-[collapsible=icon]:px-2">
          <BrandLogo to={rootPath} />
          {context && <ContextCard {...context} />}
        </SidebarHeader>
        {/* px-1 lines nav text up with the header when expanded; collapsed, it
            would push the 2rem buttons off the 3rem rail's centre line. */}
        <SidebarContent className="px-1 group-data-[collapsible=icon]:px-0">
          <NavGroups navGroups={navGroups} activeItem={activeItem} />
        </SidebarContent>
        <SidebarFooter className="border-t border-sidebar-border p-2">
          <UserMenu user={user} profilePath={profilePath} onLogout={onLogout} />
        </SidebarFooter>
        <SidebarRail />
      </Sidebar>

      <SidebarInset className="min-w-0">
        <TopBar contextTitle={context?.title} pageTitle={pageTitle ?? activeItem?.title ?? ""} actions={actions} />
        <div className="flex-1 p-4 md:p-6">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  );
}

/** Class string for small outline buttons that sit in the top bar. */
export const TOPBAR_BUTTON_CLASS =
  "inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-card px-3 text-xs font-medium text-muted-foreground shadow-xs transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none";
