/**
 * Dashboard.jsx (Nexso Admin)
 * ────────────────────────────
 * The incident dashboard: where tickets stand across every society, the latest
 * ones (each opens the assign / status sheet), and what is waiting on staff.
 * Refreshes every 30s, like the sidebar badge.
 */

import * as React from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  BadgeCheck,
  Building2,
  ChevronRight,
  CircleCheck,
  Clock,
  Hourglass,
  Inbox,
  LoaderCircle,
  Plus,
  ReceiptIndianRupee,
  Store,
  TriangleAlert,
} from "lucide-react";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/blocks/EmptyState";
import { StatCard } from "@/components/blocks/StatCard";
import { Toast, useShowToast } from "@/components/blocks/Toast";
import { ErrorBanner } from "@/components/shared/ErrorBanner";
import { AdminTicketSheet, useAdminTickets, useVendors } from "./AdminTicketSheet.jsx";
import { AdminTicketsTable, isStale } from "./AdminTicketsTable.jsx";

const RECENT = 8;
const POLL_MS = 30_000;

const TODAY_FMT = new Intl.DateTimeFormat("en-IN", { weekday: "long", day: "numeric", month: "long" });

function greeting(date = new Date()) {
  const h = date.getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/** "4 tickets waiting for a vendor, 3 in progress and 2 ready to close." */
function summary(c) {
  const parts = [
    [c.OPEN,                       "waiting for a vendor"],
    [c.ASSIGNED + c.IN_PROGRESS,   "with vendors"],
    [c.RESOLVED,                   "ready to close"],
  ].filter(([n]) => n > 0);
  if (parts.length === 0) return "All caught up. No ticket is waiting on anyone.";
  const phrases = parts.map(([n, what], i) => (i === 0 ? `${plural(n, "ticket", "tickets")} ${what}` : `${n} ${what}`));
  const last = phrases.pop();
  return `${phrases.length ? `${phrases.join(", ")} and ` : ""}${last}.`;
}

// ── Hero ────────────────────────────────────────────────────────────────────

function Hero({ counts, loading }) {
  const navigate = useNavigate();
  const hasOpen = counts.OPEN > 0;

  return (
    <section className="relative overflow-hidden rounded-2xl bg-brand-navy px-6 py-7 text-white shadow-sm sm:px-8">
      <div aria-hidden="true" className="pointer-events-none absolute -top-24 -right-16 size-72 rounded-full bg-brand-yellow/25 blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-32 right-40 size-72 rounded-full bg-brand-sky/30 blur-3xl" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.07] [background-image:radial-gradient(white_1px,transparent_1px)] [background-size:18px_18px]"
      />

      <div className="relative max-w-2xl">
        <p className="text-sm text-white/70">{greeting()} · {TODAY_FMT.format(new Date())}</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">Incident dashboard</h1>
        <div className="mt-3 min-h-6 text-[15px] text-white/85">
          {loading ? <Skeleton className="h-5 w-80 max-w-full bg-white/15" /> : summary(counts)}
        </div>

        <div className="mt-6 flex flex-wrap gap-2">
          <Button
            className="bg-brand-yellow font-semibold text-brand-navy shadow-none hover:bg-brand-yellow/90"
            onClick={() => navigate(hasOpen ? "/complaints?status=OPEN" : "/complaints")}
          >
            {hasOpen ? "Assign open tickets" : "All complaints"}
            <ArrowRight aria-hidden="true" />
          </Button>
          <Button
            variant="ghost"
            className="text-white hover:bg-white/10 hover:text-white"
            onClick={() => navigate("/onboarding/new")}
          >
            <Plus aria-hidden="true" />
            Add society
          </Button>
        </div>
      </div>
    </section>
  );
}

// ── Side column ─────────────────────────────────────────────────────────────

function AttentionRow({ icon: Icon, tone, label, count, to }) {
  return (
    <li>
      <Link
        to={to}
        className="group flex items-center gap-3 rounded-lg px-3 py-2.5 transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg", tone)}>
          <Icon className="size-[18px]" aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1 text-sm font-medium text-foreground">{label}</span>
        <span className="rounded-full bg-foreground/8 px-2 py-0.5 text-xs font-semibold text-foreground tabular-nums">{count}</span>
        <ChevronRight className="size-4 text-muted-foreground/60 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
      </Link>
    </li>
  );
}

function NeedsAttention({ stale, resolved, pendingVendors, loading }) {
  const rows = [
    { key: "stale",    icon: TriangleAlert, tone: "bg-amber-100 text-amber-700",     label: "Open for over a day",           count: stale,          to: "/complaints?status=OPEN" },
    { key: "resolved", icon: CircleCheck,   tone: "bg-emerald-100 text-emerald-700", label: "Resolved, ready to close", count: resolved, to: "/complaints?status=RESOLVED" },
    { key: "vendors",  icon: BadgeCheck,    tone: "bg-violet-100 text-violet-700",   label: "Vendors to verify",             count: pendingVendors, to: "/vendors?status=VERIFICATION_PENDING" },
  ].filter((r) => r.count > 0);

  return (
    <Card className="gap-0 py-0">
      <CardHeader className="py-5">
        <CardTitle className="text-base">Needs you</CardTitle>
        <CardDescription>Work only Nexso staff can do</CardDescription>
      </CardHeader>
      <CardContent className="px-2 pb-2">
        {loading ? (
          <div className="space-y-2 px-3 pb-3">
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
          </div>
        ) : rows.length === 0 ? (
          <p className="flex items-center gap-2 px-3 pb-4 text-sm text-muted-foreground">
            <CircleCheck className="size-4 text-emerald-600" aria-hidden="true" />
            Nothing is waiting on you.
          </p>
        ) : (
          <ul className="flex flex-col">
            {rows.map(({ key, ...r }) => <AttentionRow key={key} {...r} />)}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

const SHORTCUTS = [
  { label: "Onboard a society", description: "Details, unit structure, residents", icon: Building2,          path: "/onboarding/new" },
  { label: "Vendors",           description: "Register, verify, suspend",          icon: Store,              path: "/vendors" },
  { label: "Maintenance",       description: "Dues across every society",          icon: ReceiptIndianRupee, path: "/maintenance" },
];

function Shortcuts() {
  const navigate = useNavigate();
  return (
    <Card className="gap-0 py-0">
      <CardHeader className="py-5">
        <CardTitle className="text-base">Shortcuts</CardTitle>
      </CardHeader>
      <CardContent className="px-2 pb-2">
        <ul className="flex flex-col">
          {SHORTCUTS.map(({ label, description, icon: Icon, path }) => (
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
  );
}

// ── Recent tickets ──────────────────────────────────────────────────────────

function RecentSkeleton() {
  return (
    <div className="divide-y">
      {Array.from({ length: 6 }, (_, i) => (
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

// ── Page ────────────────────────────────────────────────────────────────────

export function Dashboard() {
  const navigate = useNavigate();
  const { tickets, loading, error, reload, replace, limit } = useAdminTickets({ pollMs: POLL_MS });
  const vendors = useVendors();
  const [toast, showToast] = useShowToast();

  const [selectedId, setSelectedId] = React.useState(null);
  const [sheetOpen, setSheetOpen] = React.useState(false);
  // Follow the polled copy so the sheet never shows a stale status.
  const selected = tickets.find((t) => t.id === selectedId) ?? null;
  const openTicket = React.useCallback((t) => { setSelectedId(t.id); setSheetOpen(true); }, []);

  const counts = React.useMemo(() => {
    const c = { OPEN: 0, ASSIGNED: 0, IN_PROGRESS: 0, RESOLVED: 0, CLOSED: 0 };
    for (const t of tickets) if (t.status in c) c[t.status] += 1;
    return c;
  }, [tickets]);
  const stale = React.useMemo(() => tickets.filter(isStale).length, [tickets]);
  const pendingVendors = vendors.filter((v) => v.verification_status === "VERIFICATION_PENDING").length;

  const onSaved = (t) => {
    replace(t);
    showToast(`${t.ticket_id || `Ticket #${t.id}`} saved.`);
  };

  const tile = (status) => () => navigate(`/complaints?status=${status}`);

  return (
    <div className="@container/page mx-auto flex w-full max-w-7xl flex-col gap-6">
      <Hero counts={counts} loading={loading} />

      <ErrorBanner message={error} onRetry={reload} />

      <section aria-label="Tickets by status" className="grid grid-cols-2 gap-3 @lg/page:gap-4 @4xl/page:grid-cols-4">
        <StatCard icon={Inbox}        tone="rose"    label="Open"        value={counts.OPEN}        loading={loading} onClick={tile("OPEN")}
          hint={stale ? `${stale} open for over a day` : "Waiting for a vendor"} />
        <StatCard icon={Hourglass}    tone="amber"   label="Assigned"    value={counts.ASSIGNED}    loading={loading} onClick={tile("ASSIGNED")}
          hint="Vendor hasn't started" />
        <StatCard icon={LoaderCircle} tone="sky"     label="In progress" value={counts.IN_PROGRESS} loading={loading} onClick={tile("IN_PROGRESS")}
          hint="Being worked on" />
        <StatCard icon={CircleCheck}  tone="emerald" label="Resolved"    value={counts.RESOLVED}    loading={loading} onClick={tile("RESOLVED")}
          hint="Ready for you to close" />
      </section>

      <div className="grid items-start gap-6 @5xl/page:grid-cols-3">
        <Card className="gap-0 overflow-hidden py-0 @5xl/page:col-span-2">
          <CardHeader className="border-b py-5">
            <CardTitle className="text-base">Latest tickets</CardTitle>
            <CardDescription>Open one to assign a vendor or move it along</CardDescription>
            <CardAction>
              <Button variant="ghost" size="sm" asChild className="text-brand-navy hover:text-brand-navy">
                <Link to="/complaints">
                  View all
                  <ArrowRight aria-hidden="true" />
                </Link>
              </Button>
            </CardAction>
          </CardHeader>
          <CardContent className="px-0">
            {loading ? (
              <RecentSkeleton />
            ) : tickets.length === 0 ? (
              <EmptyState icon={Inbox} title="No tickets yet">
                When a resident reports a problem on WhatsApp, it lands here.
              </EmptyState>
            ) : (
              <AdminTicketsTable tickets={tickets.slice(0, RECENT)} onOpen={openTicket} sortable={false} />
            )}
          </CardContent>
          {tickets.length === limit && (
            <p className="flex items-center gap-1.5 border-t px-6 py-3 text-xs text-muted-foreground">
              <Clock className="size-3.5" aria-hidden="true" />
              Counts cover the latest {limit} tickets.
            </p>
          )}
        </Card>

        <div className="grid items-start gap-6 @2xl/page:grid-cols-2 @5xl/page:grid-cols-1">
          <NeedsAttention stale={stale} resolved={counts.RESOLVED} pendingVendors={pendingVendors} loading={loading} />
          <Shortcuts />
        </div>
      </div>

      <AdminTicketSheet
        ticket={selected}
        open={sheetOpen && !!selected}
        onOpenChange={setSheetOpen}
        vendors={vendors}
        onSaved={onSaved}
      />
      <Toast msg={toast} />
    </div>
  );
}
