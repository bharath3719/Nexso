/**
 * Complaints.jsx (Nexso Admin)
 * ─────────────────────────────
 * Every ticket on the platform (the latest 200, the API's cap): status tabs,
 * search, sortable / paged table. Opening a ticket gives the same assign /
 * status sheet as the Dashboard. The status filter lives in `?status=`, so the
 * Dashboard's tiles land on the right tab.
 */

import * as React from "react";
import { useSearchParams } from "react-router-dom";
import { Inbox, RefreshCw, Search, SearchX } from "lucide-react";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState } from "@/components/blocks/EmptyState";
import { PageHeader } from "@/components/blocks/PageHeader";
import { TICKET_STATUS } from "@/components/blocks/TicketStatusBadge";
import { Toast, useShowToast } from "@/components/blocks/Toast";
import { ErrorBanner } from "@/components/shared/ErrorBanner";
import { AdminTicketSheet, useAdminTickets, useVendors } from "./AdminTicketSheet.jsx";
import { AdminTicketsTable } from "./AdminTicketsTable.jsx";

const PAGE_SIZE = 15;
const POLL_MS = 30_000;

const FILTERS = [
  { value: "ALL", label: "All" },
  ...Object.entries(TICKET_STATUS).map(([value, s]) => ({ value, label: s.label })),
];

const SEARCH_FIELDS = [
  "ticket_id", "id", "category", "description", "raised_by_name", "raised_by_number",
  "society_name", "raised_by_apartment", "vendor_name",
];

const matches = (t, q) => SEARCH_FIELDS.some((f) => String(t[f] ?? "").toLowerCase().includes(q));

function ListSkeleton() {
  return (
    <div className="divide-y">
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i} className="flex items-center gap-4 px-6 py-4">
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-3 w-72 max-w-full" />
          </div>
          <Skeleton className="h-5 w-20 rounded-full" />
        </div>
      ))}
    </div>
  );
}

export function ComplaintsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const param = searchParams.get("status");
  const status = FILTERS.some((f) => f.value === param) ? param : "ALL";
  const setStatus = (v) => setSearchParams(v === "ALL" ? {} : { status: v }, { replace: true });

  const [query, setQuery] = React.useState("");
  const { tickets, loading, refreshing, error, reload, replace, limit } = useAdminTickets({ pollMs: POLL_MS });
  const vendors = useVendors();
  const [toast, showToast] = useShowToast();

  const [selectedId, setSelectedId] = React.useState(null);
  const [sheetOpen, setSheetOpen] = React.useState(false);
  const selected = tickets.find((t) => t.id === selectedId) ?? null;
  const openTicket = React.useCallback((t) => { setSelectedId(t.id); setSheetOpen(true); }, []);

  const counts = React.useMemo(() => {
    const c = { ALL: tickets.length };
    for (const t of tickets) c[t.status] = (c[t.status] || 0) + 1;
    return c;
  }, [tickets]);

  const q = query.trim().toLowerCase();
  const inTab = React.useMemo(
    () => (status === "ALL" ? tickets : tickets.filter((t) => t.status === status)),
    [tickets, status],
  );
  const visible = React.useMemo(() => (q ? inTab.filter((t) => matches(t, q)) : inTab), [inTab, q]);

  const filterLabel = FILTERS.find((f) => f.value === status)?.label ?? "";

  const onSaved = (t) => {
    replace(t);
    showToast(`${t.ticket_id || `Ticket #${t.id}`} saved.`);
  };

  let body;
  if (loading) {
    body = <ListSkeleton />;
  } else if (inTab.length === 0) {
    body = status === "ALL"
      ? <EmptyState icon={Inbox} title="No tickets yet">When a resident reports a problem on WhatsApp, it lands here.</EmptyState>
      : <EmptyState icon={Inbox} title={`No ${filterLabel.toLowerCase()} tickets`}>Try another status.</EmptyState>;
  } else if (visible.length === 0) {
    body = (
      <EmptyState icon={SearchX} title={`Nothing matches “${query.trim()}”`}>
        <Button variant="link" size="sm" className="h-auto p-0" onClick={() => setQuery("")}>Clear search</Button>
      </EmptyState>
    );
  } else {
    body = (
      <AdminTicketsTable
        tickets={visible}
        onOpen={openTicket}
        pageSize={PAGE_SIZE}
        resetKey={`${status}|${q}`}
      />
    );
  }

  return (
    <div className="@container/page mx-auto flex w-full max-w-7xl flex-col gap-6">
      <PageHeader
        title="Complaints"
        description="Every ticket raised on WhatsApp, across all societies. Open one to assign a vendor or move it along."
        actions={
          <Button variant="outline" size="sm" onClick={reload} disabled={loading || refreshing}>
            <RefreshCw className={cn((loading || refreshing) && "animate-spin")} aria-hidden="true" />
            Refresh
          </Button>
        }
      />

      <ErrorBanner message={error} onRetry={reload} />

      <Card className="gap-0 overflow-hidden py-0">
        <div className="flex flex-col gap-3 border-b p-4 @3xl/page:flex-row @3xl/page:items-center @3xl/page:justify-between">
          <Tabs value={status} onValueChange={setStatus} className="min-w-0">
            <div className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <TabsList aria-label="Filter by status">
                {FILTERS.map((f) => {
                  const n = counts[f.value] || 0;
                  return (
                    <TabsTrigger
                      key={f.value}
                      value={f.value}
                      aria-label={!loading ? `${f.label}, ${n}` : undefined}
                      className="group/trigger px-3"
                    >
                      {f.label}
                      {!loading && n > 0 && (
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
              placeholder="Search tickets, residents, societies"
              aria-label="Search tickets"
              className="pl-8"
            />
          </div>
        </div>

        <CardContent className="px-0">{body}</CardContent>
      </Card>

      {!loading && tickets.length === limit && (
        <p className="-mt-3 text-xs text-muted-foreground">Showing the latest {limit} tickets.</p>
      )}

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
