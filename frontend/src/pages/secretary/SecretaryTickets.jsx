/**
 * SecretaryTickets.jsx
 * ─────────────────────
 * Read-only view of the society's service tickets. Secretaries can filter,
 * search and open a ticket. Assigning and closing belong to Nexso staff
 * (/api/tickets is admin-only), so this page has no write actions.
 */

import * as React from "react";
import { ChevronRight, Inbox, RefreshCw, Search, SearchX } from "lucide-react";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageHeader } from "@/components/blocks/PageHeader";
import { TICKET_STATUS, TicketStatusBadge } from "@/components/blocks/TicketStatusBadge";
import { TicketRowButton, TicketTitle, ticketAge } from "@/components/blocks/TicketTitle";
import { TicketDetailSheet } from "@/components/blocks/TicketDetailSheet";
import { ErrorBanner, getErrMsg } from "@/components/shared/ErrorBanner";
import { api } from "@/services/api";
import { formatDateShort } from "@/utils/formatDate";

const LIMIT = 100;

const FILTERS = [
  { value: "ALL", label: "All" },
  ...Object.entries(TICKET_STATUS).map(([value, s]) => ({ value, label: s.label })),
];

const SEARCH_FIELDS = ["ticket_id", "category", "description", "raised_by_name", "vendor_name"];

function matches(t, q) {
  return SEARCH_FIELDS.some((f) => String(t[f] ?? "").toLowerCase().includes(q));
}

// An Open ticket more than a day old is the one to chase. (The escalation
// scheduler bumps it to High after 24h as well.)
function isStale(t) {
  return t.status === "OPEN" && Date.now() - new Date(t.created_at).getTime() > 864e5;
}

// ── Pieces ──────────────────────────────────────────────────────────────────

function Age({ t, className }) {
  return (
    <span
      title={formatDateShort(t.created_at)}
      className={cn("tabular-nums", isStale(t) ? "font-medium text-amber-700" : "text-muted-foreground", className)}
    >
      {ticketAge(t.created_at)}
    </span>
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
          <Skeleton className="hidden h-4 w-24 @xl/tickets:block" />
          <Skeleton className="h-5 w-20 rounded-full" />
        </div>
      ))}
    </div>
  );
}

function EmptyState({ icon: Icon, title, children }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
      <span className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <p className="mt-4 text-sm font-medium text-foreground">{title}</p>
      {children && <div className="mt-1 max-w-sm text-sm text-muted-foreground">{children}</div>}
    </div>
  );
}

function TicketsTable({ tickets, onOpen }) {
  return (
    <Table className="table-fixed">
      <TableHeader>
        <TableRow className="bg-muted/50 hover:bg-muted/50">
          <TableHead className="w-[44%] pl-6 text-xs font-medium text-muted-foreground">Ticket</TableHead>
          <TableHead className="text-xs font-medium text-muted-foreground">Raised by</TableHead>
          <TableHead className="hidden text-xs font-medium text-muted-foreground @3xl/tickets:table-cell">Vendor</TableHead>
          <TableHead className="w-32 text-xs font-medium text-muted-foreground">Status</TableHead>
          <TableHead className="w-28 text-right text-xs font-medium text-muted-foreground">Raised</TableHead>
          <TableHead className="w-10 pr-4"><span className="sr-only">Open</span></TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {tickets.map((t) => (
          <TableRow key={t.id} className="group relative">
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
            <TableCell className="text-right text-xs"><Age t={t} /></TableCell>
            <TableCell className="pr-4">
              <ChevronRight className="size-4 text-muted-foreground/50 transition-transform group-hover:translate-x-0.5 group-hover:text-muted-foreground" aria-hidden="true" />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function TicketsList({ tickets, onOpen }) {
  return (
    <ul className="divide-y">
      {tickets.map((t) => (
        <li key={t.id} className="relative flex items-start gap-3 px-5 py-3.5 transition-colors hover:bg-muted/50">
          <TicketRowButton t={t} onOpen={onOpen} />
          <div className="min-w-0 flex-1">
            <TicketTitle t={t} />
            <p className="mt-1 truncate text-xs text-muted-foreground">
              {t.raised_by_name || "Unknown"} · <Age t={t} className="text-xs" />
            </p>
          </div>
          <TicketStatusBadge status={t.status} />
        </li>
      ))}
    </ul>
  );
}

// ── Page ────────────────────────────────────────────────────────────────────

export function SecretaryTickets() {
  const [status,  setStatus]  = React.useState("ALL");
  const [query,   setQuery]   = React.useState("");
  const [tickets, setTickets] = React.useState([]);
  const [loading, setLoading] = React.useState(true);
  const [error,   setError]   = React.useState("");
  const [selected,  setSelected]  = React.useState(null);
  const [sheetOpen, setSheetOpen] = React.useState(false);

  // Switching tabs quickly can resolve requests out of order; only the
  // latest one may write state.
  const requestId = React.useRef(0);

  const load = React.useCallback(async (s) => {
    const id = ++requestId.current;
    setLoading(true);
    setError("");
    try {
      const params = { limit: LIMIT };
      if (s && s !== "ALL") params.status = s;
      const data = await api.secretary.tickets(params);
      if (id === requestId.current) setTickets(data.tickets || []);
    } catch (err) {
      if (id === requestId.current) setError(getErrMsg(err, "Failed to load tickets."));
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, []);

  React.useEffect(() => { load(status); }, [load, status]);

  const q = query.trim().toLowerCase();
  const visible = React.useMemo(() => (q ? tickets.filter((t) => matches(t, q)) : tickets), [tickets, q]);

  const openTicket = (t) => { setSelected(t); setSheetOpen(true); };
  const filterLabel = FILTERS.find((f) => f.value === status)?.label ?? "";

  let summary = "";
  if (!loading) {
    if (q) summary = `${visible.length} of ${tickets.length} tickets match`;
    else if (tickets.length === LIMIT) summary = `Showing the latest ${LIMIT} tickets`;
    else summary = `${tickets.length} ${tickets.length === 1 ? "ticket" : "tickets"}`;
  }

  let body;
  if (loading) {
    body = <ListSkeleton />;
  } else if (tickets.length === 0) {
    body = status === "ALL"
      ? <EmptyState icon={Inbox} title="No tickets yet">When a resident raises a complaint, it will show up here.</EmptyState>
      : <EmptyState icon={Inbox} title={`No ${filterLabel.toLowerCase()} tickets`}>Try another status.</EmptyState>;
  } else if (visible.length === 0) {
    body = (
      <EmptyState icon={SearchX} title={`Nothing matches “${query.trim()}”`}>
        <Button variant="link" size="sm" className="h-auto p-0" onClick={() => setQuery("")}>Clear search</Button>
      </EmptyState>
    );
  } else {
    body = (
      <>
        <div className="hidden @xl/tickets:block"><TicketsTable tickets={visible} onOpen={openTicket} /></div>
        <div className="@xl/tickets:hidden"><TicketsList tickets={visible} onOpen={openTicket} /></div>
      </>
    );
  }

  return (
    <div className="nx-ui @container/page mx-auto flex w-full max-w-7xl flex-col gap-6">
      <PageHeader
        title="Tickets"
        description="Complaints raised by your residents. Nexso staff assign a vendor and sign each ticket off. You can follow every step here."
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
                {FILTERS.map((f) => (
                  <TabsTrigger key={f.value} value={f.value} className="px-3">{f.label}</TabsTrigger>
                ))}
              </TabsList>
            </div>
          </Tabs>

          <div className="relative @3xl/page:w-72">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search tickets, residents, vendors"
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

      <TicketDetailSheet ticket={selected} open={sheetOpen} onOpenChange={setSheetOpen} />
    </div>
  );
}
