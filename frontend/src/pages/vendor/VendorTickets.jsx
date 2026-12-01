/**
 * VendorTickets.jsx
 * ──────────────────
 * Every ticket assigned to this vendor. Filter by status (kept in `?status=`,
 * so the dashboard tiles and the top-bar bell can link straight to a filter),
 * search the loaded page, and either act from the row or open the side panel
 * (VendorTicketSheet) for the address, the resident's contact and the action.
 */

import * as React from "react";
import { useSearchParams } from "react-router-dom";
import { Inbox, RefreshCw, Search, SearchX } from "lucide-react";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState } from "@/components/blocks/EmptyState";
import { PageHeader } from "@/components/blocks/PageHeader";
import { TicketStatusBadge } from "@/components/blocks/TicketStatusBadge";
import { TicketRowButton, TicketTitle, ticketAge } from "@/components/blocks/TicketTitle";
import { ErrorBanner, getErrMsg } from "@/components/shared/ErrorBanner";
import { api } from "@/services/api";
import { formatDateShort } from "@/utils/formatDate";
import { NEXT_STEP, NextStepButton, VendorTicketSheet, ticketLocation, useAdvanceTicket } from "./VendorTicketSheet.jsx";

const LIMIT = 200;

// A vendor never sees OPEN: a ticket reaches them at ASSIGNED.
// `stat` is the matching key in GET /api/vendor-portal/stats.
const FILTERS = [
  { value: "ALL",         label: "All",         stat: "total" },
  { value: "ASSIGNED",    label: "Assigned",    stat: "assigned" },
  { value: "IN_PROGRESS", label: "In progress", stat: "inProgress" },
  { value: "RESOLVED",    label: "Resolved",    stat: "resolved" },
  { value: "CLOSED",      label: "Closed",      stat: "closed" },
];

const EMPTY = {
  ALL:         ["No tickets yet",        "When a society assigns you a job, it will show up here."],
  ASSIGNED:    ["No new jobs",           "Nothing is waiting for you to start."],
  IN_PROGRESS: ["Nothing in progress",   "Jobs you've started show up here until you mark them resolved."],
  RESOLVED:    ["No resolved tickets",   "Jobs you mark resolved wait here until they're signed off."],
  CLOSED:      ["No closed tickets",     "Signed-off jobs end up here."],
};

const SEARCH_FIELDS = ["ticket_id", "category", "description", "society_name", "resident_name", "tower_name", "unit_number", "resident_apartment"];

function matches(t, q) {
  return SEARCH_FIELDS.some((f) => String(t[f] ?? "").toLowerCase().includes(q));
}

// ── Pieces ──────────────────────────────────────────────────────────────────

function Age({ t, className }) {
  return (
    <span title={formatDateShort(t.created_at)} className={cn("text-muted-foreground tabular-nums", className)}>
      {ticketAge(t.created_at)}
    </span>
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

function ListSkeleton() {
  return (
    <div className="divide-y">
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i} className="flex items-center gap-4 px-6 py-4">
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-3 w-72 max-w-full" />
          </div>
          <Skeleton className="hidden h-4 w-28 @xl/tickets:block" />
          <Skeleton className="h-5 w-20 rounded-full" />
        </div>
      ))}
    </div>
  );
}

// The action button sits above the row's stretched open-button (z-10).
function RowAction({ t, pendingId, onAdvance }) {
  return (
    <NextStepButton
      t={t}
      size="sm"
      pending={pendingId === t.id}
      onClick={() => onAdvance(t)}
      className="relative z-20"
    />
  );
}

function TicketsTable({ tickets, onOpen, pendingId, onAdvance }) {
  return (
    <Table className="table-fixed">
      <TableHeader>
        <TableRow className="bg-muted/50 hover:bg-muted/50">
          <TableHead className="w-[40%] pl-6 text-xs font-medium text-muted-foreground">Ticket</TableHead>
          <TableHead className="text-xs font-medium text-muted-foreground">Where</TableHead>
          <TableHead className="w-32 text-xs font-medium text-muted-foreground">Status</TableHead>
          <TableHead className="hidden w-28 text-xs font-medium text-muted-foreground @3xl/tickets:table-cell">Raised</TableHead>
          <TableHead className="w-44 pr-6 text-right text-xs font-medium text-muted-foreground">
            <span className="sr-only">Next step</span>
          </TableHead>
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
            <TableCell className="hidden text-xs @3xl/tickets:table-cell"><Age t={t} /></TableCell>
            <TableCell className="pr-6 text-right">
              <RowAction t={t} pendingId={pendingId} onAdvance={onAdvance} />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function TicketsList({ tickets, onOpen, pendingId, onAdvance }) {
  return (
    <ul className="divide-y">
      {tickets.map((t) => (
        <li key={t.id} className="relative px-5 py-3.5 transition-colors hover:bg-muted/50">
          <TicketRowButton t={t} onOpen={onOpen} />
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <TicketTitle t={t} />
              <p className="mt-1 truncate text-xs text-muted-foreground">
                {[t.society_name, ticketLocation(t, { withFloor: false })].filter(Boolean).join(" · ") || "—"}
                {" · "}
                <Age t={t} className="text-xs" />
              </p>
            </div>
            <TicketStatusBadge status={t.status} />
          </div>
          {NEXT_STEP[t.status] && (
            <div className="mt-3">
              <RowAction t={t} pendingId={pendingId} onAdvance={onAdvance} />
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

// ── Page ────────────────────────────────────────────────────────────────────

export function VendorTickets() {
  const [searchParams, setSearchParams] = useSearchParams();
  const param = searchParams.get("status");
  const status = FILTERS.some((f) => f.value === param) ? param : "ALL";
  const setStatus = (value) =>
    setSearchParams(value === "ALL" ? {} : { status: value }, { replace: true });

  const [query,   setQuery]   = React.useState("");
  const [tickets, setTickets] = React.useState([]);
  const [stats,   setStats]   = React.useState(null);
  const [loading, setLoading] = React.useState(true);
  const [error,   setError]   = React.useState("");

  const { advance, pendingId, confirmDialog } = useAdvanceTicket();
  const [selected,    setSelected]    = React.useState(null);
  const [sheetOpen,   setSheetOpen]   = React.useState(false);
  const [sheetError,  setSheetError]  = React.useState("");

  // Switching tabs quickly can resolve requests out of order; only the latest
  // one may write state.
  const requestId = React.useRef(0);

  // `silent` refreshes in place (after an action) instead of skeletoning.
  const load = React.useCallback(async (s, { silent = false } = {}) => {
    const id = ++requestId.current;
    if (!silent) setLoading(true);
    setError("");
    try {
      const params = { limit: LIMIT };
      if (s !== "ALL") params.status = s;
      const [data, counts] = await Promise.all([
        api.vendorPortal.tickets(params),
        api.vendorPortal.stats().catch(() => null), // only feeds the tab counts
      ]);
      if (id !== requestId.current) return;
      setTickets(data.tickets || []);
      if (counts) setStats(counts);
    } catch (err) {
      if (id === requestId.current) setError(getErrMsg(err, "Failed to load tickets."));
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, []);

  React.useEffect(() => { load(status); }, [load, status]);

  const openTicket = (t) => { setSelected(t); setSheetError(""); setSheetOpen(true); };

  async function handleAdvance(t, { fromSheet = false } = {}) {
    if (fromSheet) setSheetError(""); else setError("");
    const res = await advance(t);
    if (res.error) {
      if (fromSheet) setSheetError(res.error);
      else setError(`${t.ticket_id || `#${t.id}`}: ${res.error}`);
    }
    if (res.ticket) {
      const patch = (x) => (x.id === res.ticket.id ? { ...x, status: res.ticket.status, updated_at: res.ticket.updated_at } : x);
      setTickets((prev) => prev.map(patch));
      setSelected((prev) => (prev ? patch(prev) : prev));
      load(status, { silent: true });
    }
  }

  const q = query.trim().toLowerCase();
  const visible = React.useMemo(() => (q ? tickets.filter((t) => matches(t, q)) : tickets), [tickets, q]);

  let summary = "";
  if (!loading) {
    if (q) summary = `${visible.length} of ${tickets.length} tickets match`;
    else if (tickets.length === LIMIT) summary = `Showing the first ${LIMIT} tickets`;
    else summary = `${tickets.length} ${tickets.length === 1 ? "ticket" : "tickets"}`;
  }

  let body;
  if (loading) {
    body = <ListSkeleton />;
  } else if (tickets.length === 0) {
    const [title, text] = EMPTY[status];
    body = <EmptyState icon={Inbox} title={title}>{text}</EmptyState>;
  } else if (visible.length === 0) {
    body = (
      <EmptyState icon={SearchX} title={`Nothing matches “${query.trim()}”`}>
        <Button variant="link" size="sm" className="h-auto p-0" onClick={() => setQuery("")}>Clear search</Button>
      </EmptyState>
    );
  } else {
    const props = { tickets: visible, onOpen: openTicket, pendingId, onAdvance: handleAdvance };
    body = (
      <>
        <div className="hidden @xl/tickets:block"><TicketsTable {...props} /></div>
        <div className="@xl/tickets:hidden"><TicketsList {...props} /></div>
      </>
    );
  }

  return (
    <div className="nx-ui @container/page mx-auto flex w-full max-w-7xl flex-col gap-6">
      <PageHeader
        title="My tickets"
        description="Jobs assigned to you. Press Start work when you begin and Mark resolved when it's done. The resident gets a WhatsApp at each step."
        actions={
          <Button variant="outline" size="sm" onClick={() => load(status)} disabled={loading}>
            <RefreshCw className={cn(loading && "animate-spin")} aria-hidden="true" />
            Refresh
          </Button>
        }
      />

      <ErrorBanner message={error} onRetry={() => load(status)} />

      <Card className="gap-0 overflow-hidden py-0">
        <div className="flex flex-col gap-3 border-b p-4 @3xl/page:flex-row @3xl/page:items-center @3xl/page:justify-between">
          <Tabs value={status} onValueChange={setStatus} className="min-w-0">
            {/* scrolls sideways on phones instead of wrapping */}
            <div className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <TabsList aria-label="Filter by status">
                {FILTERS.map((f) => {
                  const n = stats?.[f.stat];
                  return (
                    <TabsTrigger
                      key={f.value}
                      value={f.value}
                      aria-label={n > 0 ? `${f.label}, ${n}` : undefined}
                      className="group/trigger px-3"
                    >
                      {f.label}
                      {n > 0 && (
                        <span className="rounded-full bg-foreground/8 px-1.5 text-[11px] font-semibold text-muted-foreground tabular-nums group-data-[state=active]/trigger:bg-brand-navy group-data-[state=active]/trigger:text-white">
                          {n}
                        </span>
                      )}
                    </TabsTrigger>
                  );
                })}
              </TabsList>
            </div>
          </Tabs>

          <div className="relative @3xl/page:w-72">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search tickets, societies, residents"
              aria-label="Search tickets"
              className="pl-8"
            />
          </div>
        </div>

        <CardContent className="@container/tickets px-0">{body}</CardContent>

        {summary && (
          <div className="border-t px-6 py-3 text-xs text-muted-foreground" aria-live="polite">{summary}</div>
        )}
      </Card>

      <VendorTicketSheet
        ticket={selected}
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        pending={pendingId != null && pendingId === selected?.id}
        error={sheetError}
        onAdvance={(t) => handleAdvance(t, { fromSheet: true })}
      />
      {confirmDialog}
    </div>
  );
}
