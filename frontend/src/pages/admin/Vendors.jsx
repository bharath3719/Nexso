/**
 * Vendors.jsx (Nexso Admin)
 * ──────────────────────────
 * Register vendors, run verification, and find the right one for a job.
 * Status tabs (the verification queue is "Awaiting verification", also
 * reachable as ?status=VERIFICATION_PENDING from the Dashboard), search, and
 * trade / active / emergency filters, all client-side over GET /api/vendors.
 */

import * as React from "react";
import { useSearchParams } from "react-router-dom";
import { Check, ChevronRight, Plus, Search, SearchX, Siren, Store, Wrench, X } from "lucide-react";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList,
} from "@/components/ui/command";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DataTable, DataTablePagination, useDataTable } from "@/components/blocks/DataTable";
import { EmptyState } from "@/components/blocks/EmptyState";
import { NameAvatar } from "@/components/blocks/NameAvatar";
import { PageHeader } from "@/components/blocks/PageHeader";
import { SimpleSelect } from "@/components/blocks/SimpleSelect";
import { Toast, useShowToast } from "@/components/blocks/Toast";
import { ErrorBanner, getErrMsg } from "@/components/shared/ErrorBanner";
import VendorDetail from "@/components/vendors/VendorDetail";
import { VendorFormDialog } from "@/components/vendors/VendorFormDialog";
import {
  InactiveTag, TradeChips, VENDOR_STATUS, VendorStatusBadge, vendorStatusOf,
} from "@/components/vendors/vendorStatus";
import { VENDOR_CATEGORY_LIST } from "@/constants";
import { api } from "@/services/api";
import { formatDateShort } from "@/utils/formatDate";

const PAGE_SIZE = 20;

const TABS = [
  { value: "ALL",                  label: "All" },
  { value: "VERIFICATION_PENDING", label: "Awaiting verification" },
  { value: "APPROVED",             label: "Approved" },
  { value: "SUSPENDED",            label: "Suspended" },
  { value: "REJECTED",             label: "Rejected" },
  { value: "INACTIVE",             label: "Inactive" }, // legacy rows with no status; tab shown only if any exist
];
const STATUS_ORDER = ["VERIFICATION_PENDING", "APPROVED", "SUSPENDED", "REJECTED", "INACTIVE"];

const ACTIVE_OPTIONS = [
  { value: "ALL", label: "Active or not" },
  { value: "YES", label: "Active only" },
  { value: "NO",  label: "Inactive only" },
];

const SEARCH_FIELDS = ["name", "business_name", "owner_name", "phone", "email", "whatsapp_number", "gst"];

// ── Filters ─────────────────────────────────────────────────────────────────

function TradeFilter({ value, onChange }) {
  const toggle = (t) => onChange(value.includes(t) ? value.filter((x) => x !== t) : [...value, t]);
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" className={cn(value.length > 0 && "border-brand-navy/40 bg-secondary")}>
          <Wrench aria-hidden="true" />
          Trades
          {value.length > 0 && (
            <span className="rounded-full bg-brand-navy px-1.5 text-[11px] font-semibold text-white tabular-nums">{value.length}</span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-0" align="start">
        <Command>
          <CommandInput placeholder="Search trades…" />
          <CommandList>
            <CommandEmpty>No trade matches.</CommandEmpty>
            <CommandGroup>
              {VENDOR_CATEGORY_LIST.map((t) => {
                const on = value.includes(t);
                return (
                  <CommandItem key={t} value={t} onSelect={() => toggle(t)}>
                    <span
                      className={cn(
                        "flex size-4 items-center justify-center rounded-sm border",
                        on ? "border-brand-navy bg-brand-navy text-white" : "border-input",
                      )}
                      aria-hidden="true"
                    >
                      {on && <Check className="size-3 text-white" />}
                    </span>
                    {t}
                  </CommandItem>
                );
              })}
            </CommandGroup>
          </CommandList>
          {value.length > 0 && (
            <div className="border-t p-1">
              <Button variant="ghost" size="sm" className="w-full" onClick={() => onChange([])}>Clear trades</Button>
            </div>
          )}
        </Command>
      </PopoverContent>
    </Popover>
  );
}

// ── Table ───────────────────────────────────────────────────────────────────

function RowButton({ v, onOpen }) {
  return (
    <button
      type="button"
      onClick={() => onOpen(v)}
      aria-label={`Open vendor ${v.name}`}
      className="absolute inset-0 z-10 cursor-pointer focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset"
    />
  );
}

function VendorName({ v }) {
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <NameAvatar name={v.name} className="size-8" />
      <span className="min-w-0">
        <span className="flex items-center gap-1.5">
          <span className="truncate font-medium text-foreground">{v.name}</span>
          {v.emergency_availability && (
            <Siren className="size-3.5 shrink-0 text-rose-600" aria-label="Takes emergency call-outs" />
          )}
        </span>
        <span className="block truncate text-xs text-muted-foreground">{v.business_name || v.owner_name || "—"}</span>
      </span>
    </span>
  );
}

function StatusCell({ v }) {
  const status = vendorStatusOf(v);
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      <VendorStatusBadge status={status} />
      {v.active === false && status !== "INACTIVE" && <InactiveTag />}
    </span>
  );
}

function buildColumns(onOpen) {
  return [
    {
      id: "vendor",
      header: "Vendor",
      accessorFn: (v) => (v.name || "").toLowerCase(),
      sortingFn: "text",
      cell: ({ row }) => (
        <>
          <RowButton v={row.original} onOpen={onOpen} />
          <VendorName v={row.original} />
        </>
      ),
      meta: { className: "w-[30%]" },
    },
    {
      id: "contact",
      header: "Contact",
      enableSorting: false,
      cell: ({ row }) => (
        <div className="min-w-0 text-sm">
          <p className="truncate text-foreground/80 tabular-nums">{row.original.phone || row.original.whatsapp_number || "—"}</p>
          <p className="truncate text-xs text-muted-foreground">{row.original.email || ""}</p>
        </div>
      ),
      meta: { className: "hidden @3xl/vendors:table-cell" },
    },
    {
      id: "trades",
      header: "Trades",
      enableSorting: false,
      cell: ({ row }) => <TradeChips trades={row.original.categories || []} max={2} className="flex-nowrap overflow-hidden" />,
      meta: { className: "hidden w-[24%] @4xl/vendors:table-cell" },
    },
    {
      id: "status",
      header: "Status",
      accessorFn: (v) => STATUS_ORDER.indexOf(vendorStatusOf(v)),
      sortDescFirst: false,
      cell: ({ row }) => <StatusCell v={row.original} />,
      meta: { className: "w-48" },
    },
    {
      id: "added",
      header: "Added",
      accessorFn: (v) => new Date(v.created_at).getTime() || 0,
      sortDescFirst: true,
      cell: ({ row }) => <span className="text-xs text-muted-foreground tabular-nums">{row.original.created_at ? formatDateShort(row.original.created_at) : "—"}</span>,
      meta: { className: "hidden w-28 @5xl/vendors:table-cell", align: "right" },
    },
    {
      id: "open",
      header: () => <span className="sr-only">Open</span>,
      enableSorting: false,
      cell: () => (
        <ChevronRight className="size-4 text-muted-foreground/50 transition-transform group-hover:translate-x-0.5 group-hover:text-muted-foreground" aria-hidden="true" />
      ),
      meta: { className: "w-10 pl-0" },
    },
  ];
}

function VendorsList({ rows, onOpen }) {
  return (
    <ul className="divide-y">
      {rows.map((v) => (
        <li key={v.id} className="relative flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-muted/50">
          <RowButton v={v} onOpen={onOpen} />
          <div className="min-w-0 flex-1"><VendorName v={v} /></div>
          <VendorStatusBadge status={vendorStatusOf(v)} />
        </li>
      ))}
    </ul>
  );
}

function ListSkeleton() {
  return (
    <div className="divide-y">
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="flex items-center gap-3 px-6 py-3.5">
          <Skeleton className="size-8 rounded-full" />
          <div className="flex-1 space-y-2"><Skeleton className="h-4 w-40" /><Skeleton className="h-3 w-28" /></div>
          <Skeleton className="h-5 w-24 rounded-full" />
        </div>
      ))}
    </div>
  );
}

// ── Page ────────────────────────────────────────────────────────────────────

export function VendorsPage() {
  const [vendors, setVendors] = React.useState(null);
  const [error, setError] = React.useState("");
  const [toast, showToast] = useShowToast();

  const [searchParams, setSearchParams] = useSearchParams();
  const param = searchParams.get("status");
  const status = TABS.some((t) => t.value === param) ? param : "ALL";
  const setStatus = (v) => setSearchParams(v === "ALL" ? {} : { status: v }, { replace: true });

  const [query, setQuery] = React.useState("");
  const [trades, setTrades] = React.useState([]);
  const [activeFilter, setActiveFilter] = React.useState("ALL");
  const [emergencyOnly, setEmergencyOnly] = React.useState(false);

  const [selectedId, setSelectedId] = React.useState(null);
  const [sheetOpen, setSheetOpen] = React.useState(false);
  const [addOpen, setAddOpen] = React.useState(false);

  const load = React.useCallback(async () => {
    setError("");
    try {
      const data = await api.vendors.list({ limit: 200 });
      setVendors(data.vendors || []);
    } catch (e) {
      setError(getErrMsg(e, "Error loading vendors."));
      setVendors((v) => v ?? []);
    }
  }, []);
  React.useEffect(() => { load(); }, [load]);

  const all = React.useMemo(() => vendors || [], [vendors]);
  const loading = vendors === null;
  const selected = all.find((v) => v.id === selectedId) ?? null;
  const openVendor = React.useCallback((v) => { setSelectedId(v.id); setSheetOpen(true); }, []);

  const counts = React.useMemo(() => {
    const c = { ALL: all.length };
    for (const v of all) { const s = vendorStatusOf(v); c[s] = (c[s] || 0) + 1; }
    return c;
  }, [all]);

  const q = query.trim().toLowerCase();
  const filtersOn = trades.length > 0 || activeFilter !== "ALL" || emergencyOnly;
  const clearFilters = () => { setTrades([]); setActiveFilter("ALL"); setEmergencyOnly(false); setQuery(""); };

  const inTab = React.useMemo(
    () => (status === "ALL" ? all : all.filter((v) => vendorStatusOf(v) === status)),
    [all, status],
  );
  const visible = React.useMemo(() => inTab.filter((v) => {
    if (q && !SEARCH_FIELDS.some((f) => String(v[f] ?? "").toLowerCase().includes(q))) return false;
    if (trades.length && !(v.categories || []).some((c) => trades.includes(c))) return false;
    if (activeFilter === "YES" && v.active === false) return false;
    if (activeFilter === "NO" && v.active !== false) return false;
    if (emergencyOnly && !v.emergency_availability) return false;
    return true;
  }), [inTab, q, trades, activeFilter, emergencyOnly]);

  const columns = React.useMemo(() => buildColumns(openVendor), [openVendor]);
  const table = useDataTable({
    data: visible,
    columns,
    getRowId: (v) => String(v.id),
    initialSorting: [{ id: "added", desc: true }],
    pageSize: PAGE_SIZE,
    resetKey: `${status}|${q}|${trades.join(",")}|${activeFilter}|${emergencyOnly}`,
  });
  const rows = table.getRowModel().rows.map((r) => r.original);

  // A saved vendor replaces its row (or joins the list); the sheet stays open on it.
  const upsert = (v) => {
    if (!v) return;
    setVendors((prev) => {
      const list = prev || [];
      return list.some((x) => x.id === v.id) ? list.map((x) => (x.id === v.id ? { ...x, ...v } : x)) : [v, ...list];
    });
  };
  const onChanged = (v) => {
    const before = all.find((x) => x.id === v?.id);
    upsert(v);
    const was = vendorStatusOf(before);
    const now = vendorStatusOf(v);
    showToast(before && was !== now ? `${v.name}: ${VENDOR_STATUS[now]?.label ?? now}.` : "Vendor saved.");
  };

  let body;
  if (loading) {
    body = <ListSkeleton />;
  } else if (all.length === 0) {
    body = (
      <EmptyState
        icon={Store}
        title="No vendors yet"
        action={<Button onClick={() => setAddOpen(true)}><Plus aria-hidden="true" /> Add your first vendor</Button>}
      >
        Register the electricians, plumbers and other services that residents' tickets get routed to.
      </EmptyState>
    );
  } else if (visible.length === 0) {
    body = (
      <EmptyState icon={SearchX} title={inTab.length === 0 ? `No ${TABS.find((t) => t.value === status)?.label.toLowerCase()} vendors` : "No vendors match"}>
        {(q || filtersOn) && (
          <Button variant="link" size="sm" className="h-auto p-0" onClick={clearFilters}>Clear search and filters</Button>
        )}
      </EmptyState>
    );
  } else {
    body = (
      <div className="@container/vendors">
        <div className="hidden @xl/vendors:block"><DataTable table={table} rowClassName="group relative" /></div>
        <div className="@xl/vendors:hidden"><VendorsList rows={rows} onOpen={openVendor} /></div>
        <DataTablePagination table={table} noun={["vendor", "vendors"]} />
      </div>
    );
  }

  const tabs = TABS.filter((t) => t.value !== "INACTIVE" || counts.INACTIVE > 0);

  return (
    <div className="@container/page mx-auto flex w-full max-w-7xl flex-col gap-6">
      <PageHeader
        title="Vendors"
        description="The services residents' tickets are routed to. Register them, check their documents, and approve them for work."
        actions={
          <Button onClick={() => setAddOpen(true)}>
            <Plus aria-hidden="true" />
            Add vendor
          </Button>
        }
      />

      <ErrorBanner message={error} onRetry={load} />

      <Card className="gap-0 overflow-hidden py-0">
        <div className="grid gap-3 border-b p-4">
          <Tabs value={status} onValueChange={setStatus} className="min-w-0">
            <div className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <TabsList aria-label="Filter by verification status">
                {tabs.map((t) => {
                  const n = counts[t.value] || 0;
                  const attention = t.value === "VERIFICATION_PENDING" && n > 0;
                  return (
                    <TabsTrigger key={t.value} value={t.value} className="group/trigger px-3" aria-label={!loading ? `${t.label}, ${n}` : undefined}>
                      {t.label}
                      {!loading && n > 0 && (
                        <span
                          className={cn(
                            "rounded-full px-1.5 text-[11px] font-semibold tabular-nums",
                            attention ? "bg-amber-100 text-amber-800" : "bg-foreground/8 text-muted-foreground",
                            "group-data-[state=active]/trigger:bg-brand-navy group-data-[state=active]/trigger:text-white",
                          )}
                        >
                          {n}
                        </span>
                      )}
                    </TabsTrigger>
                  );
                })}
              </TabsList>
            </div>
          </Tabs>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full @3xl/page:w-72">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search name, phone, email, GST"
                aria-label="Search vendors"
                className="pl-8"
              />
            </div>
            <TradeFilter value={trades} onChange={setTrades} />
            <SimpleSelect
              value={activeFilter}
              onValueChange={setActiveFilter}
              options={ACTIVE_OPTIONS}
              size="sm"
              aria-label="Filter by active"
              className="w-40"
            />
            <Button
              variant="outline"
              size="sm"
              aria-pressed={emergencyOnly}
              onClick={() => setEmergencyOnly((x) => !x)}
              className={cn(emergencyOnly && "border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100 hover:text-rose-800")}
            >
              <Siren aria-hidden="true" />
              Emergency only
            </Button>
            {filtersOn && (
              <Button variant="ghost" size="sm" onClick={clearFilters} className="text-muted-foreground">
                <X aria-hidden="true" />
                Clear filters
              </Button>
            )}
          </div>
        </div>

        <CardContent className="px-0">{body}</CardContent>
      </Card>

      <VendorDetail
        vendor={selected}
        isOpen={sheetOpen && !!selected}
        onClose={() => setSheetOpen(false)}
        onChanged={onChanged}
      />

      <VendorFormDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        onSaved={(v) => { upsert(v); showToast(`${v?.name || "Vendor"} added.`); }}
      />

      <Toast msg={toast} />
    </div>
  );
}
