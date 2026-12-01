import * as React from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  ChevronRight,
  CircleCheck,
  ClipboardList,
  House,
  Inbox,
  LoaderCircle,
  Send,
  Siren,
  UserPlus,
  Users,
  Wallet,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatCard } from "@/components/blocks/StatCard";
import { TicketStatusBadge } from "@/components/blocks/TicketStatusBadge";
import { TicketRowButton, TicketTitle } from "@/components/blocks/TicketTitle";
import { TicketDetailSheet } from "@/components/blocks/TicketDetailSheet";
import { useDashboardData } from "@/hooks/useDashboardData";
import { ErrorBanner } from "@/components/shared/ErrorBanner";
import { api } from "@/services/api";
import { formatDayMonth } from "@/utils/formatDate";

const QUICK_ACTIONS = [
  { label: "Add resident",  description: "Register a new owner or tenant",   icon: UserPlus,      path: "/secretary/residents" },
  { label: "Broadcast",     description: "Message all or selected residents", icon: Send,          path: "/secretary/broadcast" },
  { label: "Log expense",   description: "Record a society expense",          icon: Wallet,        path: "/secretary/expenses" },
  { label: "All tickets",   description: "Follow every complaint to sign-off",  icon: ClipboardList, path: "/secretary/tickets" },
];

function greeting(date = new Date()) {
  const h = date.getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

const TODAY_FMT = new Intl.DateTimeFormat("en-IN", { weekday: "long", day: "numeric", month: "long" });

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/**
 * One-line ticket summary for the hero, e.g. "3 tickets waiting to be
 * assigned, 2 in progress and 1 awaiting sign-off."
 * A vendor takes a ticket as far as RESOLVED; Nexso staff then close it
 * (/api/tickets is admin-only). The secretary only watches, so don't word
 * any of this as something they need to do.
 */
function ticketSummary(t) {
  if (!t) return null;
  const parts = [
    [t.open,       "waiting to be assigned"],
    [t.inProgress, "in progress"],
    [t.resolved,   "awaiting sign-off"],
  ].filter(([n]) => n > 0);

  if (parts.length === 0) return "You're all caught up. No tickets need your attention right now.";

  const phrases = parts.map(([n, what], i) => (i === 0 ? `${plural(n, "ticket", "tickets")} ${what}` : `${n} ${what}`));
  const last = phrases.pop();
  return `${phrases.length ? `${phrases.join(", ")} and ` : ""}${last}.`;
}

// ── Hero ────────────────────────────────────────────────────────────────────

function Hero({ societyName, stats, loading }) {
  const navigate = useNavigate();
  const summary = ticketSummary(stats?.tickets);

  return (
    <section className="relative overflow-hidden rounded-2xl bg-brand-navy px-6 py-7 text-white shadow-sm sm:px-8">
      {/* decorative glow in the brand's yellow + sky */}
      <div aria-hidden="true" className="pointer-events-none absolute -top-24 -right-16 size-72 rounded-full bg-brand-yellow/25 blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-32 right-40 size-72 rounded-full bg-brand-sky/30 blur-3xl" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.07] [background-image:radial-gradient(white_1px,transparent_1px)] [background-size:18px_18px]"
      />

      <div className="relative max-w-2xl">
        <p className="text-sm text-white/70">
          {greeting()} · {TODAY_FMT.format(new Date())}
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">{societyName || "My Society"}</h1>

        <div className="mt-3 min-h-6 text-[15px] text-white/85">
          {loading && !stats ? <Skeleton className="h-5 w-80 max-w-full bg-white/15" /> : summary}
        </div>

        <div className="mt-6 flex flex-wrap gap-2">
          <Button
            className="bg-brand-yellow font-semibold text-brand-navy shadow-none hover:bg-brand-yellow/90"
            onClick={() => navigate("/secretary/tickets")}
          >
            Review tickets
            <ArrowRight aria-hidden="true" />
          </Button>
          <Button
            variant="ghost"
            className="text-white hover:bg-white/10 hover:text-white"
            onClick={() => navigate("/secretary/broadcast")}
          >
            <Send aria-hidden="true" />
            Send broadcast
          </Button>
        </div>
      </div>
    </section>
  );
}

// ── Recent tickets ──────────────────────────────────────────────────────────

function TicketsEmpty() {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <span className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <Inbox className="size-5" aria-hidden="true" />
      </span>
      <p className="mt-4 text-sm font-medium text-foreground">No tickets yet</p>
      <p className="mt-1 max-w-xs text-sm text-muted-foreground">
        When a resident raises a complaint, it will show up here.
      </p>
    </div>
  );
}

function TicketsSkeleton() {
  return (
    <div className="divide-y">
      {Array.from({ length: 5 }, (_, i) => (
        <div key={i} className="flex items-center gap-4 px-6 py-3.5">
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-3 w-64 max-w-full" />
          </div>
          <Skeleton className="h-5 w-20 rounded-full" />
        </div>
      ))}
    </div>
  );
}

function RecentTickets({ tickets, loading, onOpen }) {
  return (
    <Card className="gap-0 overflow-hidden py-0 @5xl/page:col-span-2">
      <CardHeader className="border-b py-5">
        <CardTitle className="text-base">Recent tickets</CardTitle>
        <CardDescription>The latest requests from your residents</CardDescription>
        <CardAction>
          <Button variant="ghost" size="sm" asChild className="text-brand-navy hover:text-brand-navy">
            <Link to="/secretary/tickets">
              View all
              <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
        </CardAction>
      </CardHeader>

      <CardContent className="@container/tickets px-0">
        {loading ? (
          <TicketsSkeleton />
        ) : tickets.length === 0 ? (
          <TicketsEmpty />
        ) : (
          <>
            {/* wide card: table */}
            <div className="hidden @xl/tickets:block">
              <Table className="table-fixed">
                <TableHeader>
                  <TableRow className="bg-muted/50 hover:bg-muted/50">
                    <TableHead className="w-[42%] pl-6 text-xs font-medium text-muted-foreground">Ticket</TableHead>
                    <TableHead className="text-xs font-medium text-muted-foreground">Raised by</TableHead>
                    <TableHead className="hidden text-xs font-medium text-muted-foreground @3xl/tickets:table-cell">Vendor</TableHead>
                    <TableHead className="w-32 text-xs font-medium text-muted-foreground">Status</TableHead>
                    <TableHead className="w-20 pr-6 text-right text-xs font-medium text-muted-foreground">Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {tickets.map((t) => (
                    <TableRow key={t.id} className="relative">
                      <TableCell className="py-3 pl-6">
                        <TicketRowButton t={t} onOpen={onOpen} />
                        <TicketTitle t={t} />
                      </TableCell>
                      <TableCell className="truncate text-sm text-foreground/80">{t.raised_by_name || "—"}</TableCell>
                      <TableCell className="hidden truncate text-sm @3xl/tickets:table-cell">
                        {t.vendor_name
                          ? <span className="text-foreground/80">{t.vendor_name}</span>
                          : <span className="text-muted-foreground italic">Unassigned</span>}
                      </TableCell>
                      <TableCell><TicketStatusBadge status={t.status} /></TableCell>
                      <TableCell className="pr-6 text-right text-xs text-muted-foreground tabular-nums">
                        {formatDayMonth(t.created_at)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {/* narrow card: stacked list */}
            <ul className="divide-y @xl/tickets:hidden">
              {tickets.map((t) => (
                <li key={t.id} className="relative flex items-start gap-3 px-5 py-3.5 transition-colors hover:bg-muted/50">
                  <TicketRowButton t={t} onOpen={onOpen} />
                  <div className="min-w-0 flex-1">
                    <TicketTitle t={t} />
                    <p className="mt-1 text-xs text-muted-foreground">
                      {t.raised_by_name || "Unknown"} · {formatDayMonth(t.created_at)}
                    </p>
                  </div>
                  <TicketStatusBadge status={t.status} />
                </li>
              ))}
            </ul>
          </>
        )}
      </CardContent>
    </Card>
  );
}

// ── Quick actions ───────────────────────────────────────────────────────────

function QuickActions() {
  const navigate = useNavigate();

  return (
    <div className="grid items-start gap-6 @2xl/page:grid-cols-2 @5xl/page:grid-cols-1">
      <section className="rounded-xl border border-rose-200 bg-gradient-to-br from-rose-50 to-white p-5 shadow-xs">
        <div className="mb-4 flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-rose-600 text-white shadow-sm shadow-rose-600/30">
            <Siren className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="font-semibold text-rose-950">Emergency alert</h2>
            <p className="mt-0.5 text-sm text-rose-900/70">Notify every resident at once. Fire, water, lift or security.</p>
          </div>
        </div>
        <Button variant="destructive" className="w-full" onClick={() => navigate("/secretary/broadcast")}>
          Compose emergency alert
        </Button>
      </section>

      <Card className="gap-0 py-0">
        <CardHeader className="py-5">
          <CardTitle className="text-base">Quick actions</CardTitle>
        </CardHeader>
        <CardContent className="px-2 pb-2">
          <ul className="flex flex-col">
            {QUICK_ACTIONS.map(({ label, description, icon: Icon, path }) => (
              <li key={label}>
                <button
                  type="button"
                  onClick={() => navigate(path)}
                  className="group flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-navy/8 text-brand-navy transition-colors group-hover:bg-brand-navy group-hover:text-brand-yellow">
                    <Icon className="size-[18px]" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-foreground">{label}</span>
                    <span className="block truncate text-xs text-muted-foreground">{description}</span>
                  </span>
                  <ChevronRight className="size-4 text-muted-foreground/60 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}

// ── Page ────────────────────────────────────────────────────────────────────

export function SecretaryDashboard({ societyName }) {
  const navigate = useNavigate();
  const { stats, tickets, loading, error, reload } = useDashboardData(
    api.secretary.stats,
    api.secretary.tickets,
    { pollMs: 30_000 },
  );

  // The hook reports loading on every 30s poll. Only skeleton the first load,
  // so the page doesn't flash on each refresh.
  const firstLoad = loading && !stats;
  const [selected, setSelected] = React.useState(null);
  const [sheetOpen, setSheetOpen] = React.useState(false);
  const openTicket = (ticket) => { setSelected(ticket); setSheetOpen(true); };
  const r = stats?.residents;
  const t = stats?.tickets;

  return (
    <div className="nx-ui @container/page mx-auto flex w-full max-w-7xl flex-col gap-6">
      <Hero societyName={societyName} stats={stats} loading={loading} />

      <ErrorBanner message={error} onRetry={reload} />

      <section aria-label="Society at a glance" className="grid grid-cols-2 gap-3 @lg/page:gap-4 @4xl/page:grid-cols-4">
        <StatCard
          icon={Users}
          tone="navy"
          label="Residents"
          value={r?.total}
          hint={r?.pendingInvites ? `${plural(r.pendingInvites, "invite", "invites")} pending` : "Everyone invited has joined"}
          loading={firstLoad}
          onClick={() => navigate("/secretary/residents")}
        />
        <StatCard
          icon={House}
          tone="sky"
          label="Units"
          value={stats?.units?.total}
          hint="Registered in your society"
          loading={firstLoad}
        />
        <StatCard
          icon={Inbox}
          tone="amber"
          label="Open tickets"
          value={t?.open}
          hint={t?.open ? "Waiting to be assigned" : "Nothing waiting"}
          loading={firstLoad}
          onClick={() => navigate("/secretary/tickets")}
        />
        <StatCard
          icon={t?.resolved ? CircleCheck : LoaderCircle}
          tone={t?.resolved ? "emerald" : "violet"}
          label="In progress"
          value={t?.inProgress}
          hint={t?.resolved ? `${t.resolved} resolved, awaiting sign-off` : "Being handled by vendors"}
          loading={firstLoad}
          onClick={() => navigate("/secretary/tickets")}
        />
      </section>

      <div className="grid items-start gap-6 @5xl/page:grid-cols-3">
        <RecentTickets tickets={tickets} loading={firstLoad} onOpen={openTicket} />
        <QuickActions />
      </div>

      <TicketDetailSheet ticket={selected} open={sheetOpen} onOpenChange={setSheetOpen} />
    </div>
  );
}
