/**
 * VendorDashboard.jsx
 * ────────────────────
 * Vendor home: a hero that says what's waiting, KPI tiles that open My tickets
 * on the matching filter, the latest tickets (opening the same side panel as
 * My tickets, with its Start work / Mark resolved button) and a short
 * reminder of how a job moves.
 */

import * as React from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, CircleCheck, Clock, Inbox, LoaderCircle, Ticket } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState } from "@/components/blocks/EmptyState";
import { StatCard } from "@/components/blocks/StatCard";
import { TicketStatusBadge } from "@/components/blocks/TicketStatusBadge";
import { TicketRowButton, TicketTitle, ticketAge } from "@/components/blocks/TicketTitle";
import { ErrorBanner } from "@/components/shared/ErrorBanner";
import { useDashboardData } from "@/hooks/useDashboardData";
import { api } from "@/services/api";
import { formatDateShort } from "@/utils/formatDate";
import { VendorTicketSheet, ticketLocation, useAdvanceTicket } from "./VendorTicketSheet.jsx";

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

function greeting(date = new Date()) {
  const h = date.getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

const TODAY_FMT = new Intl.DateTimeFormat("en-IN", { weekday: "long", day: "numeric", month: "long" });

/** "2 new jobs waiting for you to start and 1 in progress." */
function workSummary(s) {
  if (!s) return null;
  const parts = [
    [s.assigned,   (n) => `${plural(n, "new job", "new jobs")} waiting for you to start`],
    [s.inProgress, (n) => `${n} in progress`],
  ].filter(([n]) => n > 0);

  if (parts.length === 0) {
    return s.total > 0
      ? "You're all caught up. Nothing is waiting on you right now."
      : "No jobs yet. When a society assigns you a ticket, it will show up here.";
  }
  return `${parts.map(([n, f]) => f(n)).join(" and ")}.`;
}

// ── Hero ────────────────────────────────────────────────────────────────────

function Hero({ vendorName, stats, loading }) {
  const navigate = useNavigate();
  const waiting = stats?.assigned > 0;

  return (
    <section className="relative overflow-hidden rounded-2xl bg-brand-navy px-6 py-7 text-white shadow-sm sm:px-8">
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
        <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
          {vendorName ? `Welcome, ${vendorName}` : "Welcome"}
        </h1>

        <div className="mt-3 min-h-6 text-[15px] text-white/85">
          {loading && !stats ? <Skeleton className="h-5 w-80 max-w-full bg-white/15" /> : workSummary(stats)}
        </div>

        <div className="mt-6 flex flex-wrap gap-2">
          <Button
            className="bg-brand-yellow font-semibold text-brand-navy shadow-none hover:bg-brand-yellow/90"
            onClick={() => navigate(waiting ? "/vendor/tickets?status=ASSIGNED" : "/vendor/tickets")}
          >
            {waiting ? "View new jobs" : "View my tickets"}
            <ArrowRight aria-hidden="true" />
          </Button>
        </div>
      </div>
    </section>
  );
}

// ── Recent tickets ──────────────────────────────────────────────────────────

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

function Where({ t }) {
  const loc = ticketLocation(t, { withFloor: false });
  return (
    <div className="min-w-0">
      <p className="truncate text-sm text-foreground/80">{t.society_name || "—"}</p>
      {loc && <p className="truncate text-xs text-muted-foreground">{loc}</p>}
    </div>
  );
}

function RecentTickets({ tickets, loading, onOpen }) {
  return (
    <Card className="gap-0 overflow-hidden py-0 @5xl/page:col-span-2">
      <CardHeader className="border-b py-5">
        <CardTitle className="text-base">Recent tickets</CardTitle>
        <CardDescription>New work first, then what you're working on</CardDescription>
        <CardAction>
          <Button variant="ghost" size="sm" asChild className="text-brand-navy hover:text-brand-navy">
            <Link to="/vendor/tickets">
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
          <EmptyState icon={Inbox} title="No tickets yet" className="py-14">
            When a society assigns you a job, it will show up here.
          </EmptyState>
        ) : (
          <>
            {/* wide card: table */}
            <div className="hidden @xl/tickets:block">
              <Table className="table-fixed">
                <TableHeader>
                  <TableRow className="bg-muted/50 hover:bg-muted/50">
                    <TableHead className="w-[46%] pl-6 text-xs font-medium text-muted-foreground">Ticket</TableHead>
                    <TableHead className="text-xs font-medium text-muted-foreground">Where</TableHead>
                    <TableHead className="w-32 text-xs font-medium text-muted-foreground">Status</TableHead>
                    <TableHead className="w-28 pr-6 text-right text-xs font-medium text-muted-foreground">Raised</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {tickets.map((t) => (
                    <TableRow key={t.id} className="relative">
                      <TableCell className="py-3 pl-6">
                        <TicketRowButton t={t} onOpen={onOpen} />
                        <TicketTitle t={t} />
                      </TableCell>
                      <TableCell><Where t={t} /></TableCell>
                      <TableCell><TicketStatusBadge status={t.status} /></TableCell>
                      <TableCell className="pr-6 text-right text-xs text-muted-foreground tabular-nums" title={formatDateShort(t.created_at)}>
                        {ticketAge(t.created_at)}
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
                    <p className="mt-1 truncate text-xs text-muted-foreground">
                      {[t.society_name, ticketLocation(t, { withFloor: false })].filter(Boolean).join(" · ") || "—"}
                      {" · "}
                      {ticketAge(t.created_at)}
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

// ── How a job moves ─────────────────────────────────────────────────────────

const STEPS = [
  { status: "ASSIGNED",    title: "Press Start work",    body: "when you begin, travelling to site included. The resident is told you've started." },
  { status: "IN_PROGRESS", title: "Press Mark resolved", body: "once the job is really finished. The resident is told it's done." },
  { status: "RESOLVED",    title: "You're done.",        body: "It's signed off and closed from there." },
];

function HowItWorks() {
  return (
    <Card className="gap-0 py-0">
      <CardHeader className="py-5">
        <CardTitle className="text-base">How a job moves</CardTitle>
        <CardDescription>Each press sends the resident a WhatsApp and can't be undone</CardDescription>
      </CardHeader>
      <CardContent className="px-5 pb-5">
        <ol className="grid gap-4">
          {STEPS.map((s, i) => (
            <li key={s.status} className="flex gap-3">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-brand-navy text-[11px] font-semibold text-white">
                {i + 1}
              </span>
              <div className="min-w-0 text-sm">
                <TicketStatusBadge status={s.status} />
                <p className="mt-1.5 text-muted-foreground">
                  <span className="font-medium text-foreground">{s.title}</span> {s.body}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  );
}

// ── Page ────────────────────────────────────────────────────────────────────

export function VendorDashboard({ vendorName }) {
  const navigate = useNavigate();
  const { stats, tickets, loading, error, reload } = useDashboardData(
    api.vendorPortal.stats,
    api.vendorPortal.tickets,
    { pollMs: 30_000 },
  );
  // The hook reports loading on every poll; only skeleton the first load.
  const firstLoad = loading && !stats;

  const { advance, pendingId, confirmDialog } = useAdvanceTicket();
  const [selected,    setSelected]    = React.useState(null);
  const [sheetOpen,   setSheetOpen]   = React.useState(false);
  const [actionError, setActionError] = React.useState("");

  const openTicket = (t) => { setSelected(t); setActionError(""); setSheetOpen(true); };

  async function handleAdvance(t) {
    setActionError("");
    const res = await advance(t);
    if (res.error) setActionError(res.error);
    if (res.ticket) {
      setSelected((prev) => (prev?.id === res.ticket.id ? { ...prev, ...res.ticket } : prev));
      reload();
    }
  }

  const s = stats;

  return (
    <div className="nx-ui @container/page mx-auto flex w-full max-w-7xl flex-col gap-6">
      <Hero vendorName={vendorName} stats={stats} loading={loading} />

      <ErrorBanner message={error} onRetry={reload} />

      <section aria-label="Your jobs at a glance" className="grid grid-cols-2 gap-3 @lg/page:gap-4 @4xl/page:grid-cols-4">
        <StatCard
          icon={Clock}
          tone="amber"
          label="Waiting to start"
          value={s?.assigned}
          hint={s?.assigned ? "Press Start work when you begin" : "Nothing new"}
          loading={firstLoad}
          onClick={() => navigate("/vendor/tickets?status=ASSIGNED")}
        />
        <StatCard
          icon={LoaderCircle}
          tone="sky"
          label="In progress"
          value={s?.inProgress}
          hint="Mark resolved when done"
          loading={firstLoad}
          onClick={() => navigate("/vendor/tickets?status=IN_PROGRESS")}
        />
        <StatCard
          icon={CircleCheck}
          tone="emerald"
          label="Resolved"
          value={s?.resolved}
          hint="Waiting to be signed off"
          loading={firstLoad}
          onClick={() => navigate("/vendor/tickets?status=RESOLVED")}
        />
        <StatCard
          icon={Ticket}
          tone="navy"
          label="All time"
          value={s?.total}
          hint={s ? `${s.closed} closed and signed off` : null}
          loading={firstLoad}
          onClick={() => navigate("/vendor/tickets")}
        />
      </section>

      <div className="grid items-start gap-6 @5xl/page:grid-cols-3">
        <RecentTickets tickets={tickets} loading={firstLoad} onOpen={openTicket} />
        <HowItWorks />
      </div>

      <VendorTicketSheet
        ticket={selected}
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        pending={pendingId != null && pendingId === selected?.id}
        error={actionError}
        onAdvance={handleAdvance}
      />
      {confirmDialog}
    </div>
  );
}
