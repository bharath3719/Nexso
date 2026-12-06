/**
 * AdminTicketsTable.jsx
 * ──────────────────────
 * The admin ticket list, shared by the Dashboard (latest few, unsorted) and
 * Complaints (sortable, paged). A table when its card is wide, a stacked list
 * when narrow; both open the ticket sheet from anywhere on the row.
 * Replaces the Fluent components/tickets/TicketsTable.jsx.
 */

import * as React from "react";
import { ChevronRight } from "lucide-react";
import { cn } from "cn";

import { DataTable, DataTablePagination, useDataTable } from "@/components/blocks/DataTable";
import { NameAvatar } from "@/components/blocks/NameAvatar";
import { TicketStatusBadge } from "@/components/blocks/TicketStatusBadge";
import { TicketRowButton, TicketTitle, ticketAge } from "@/components/blocks/TicketTitle";
import { formatDateShort } from "@/utils/formatDate";

const LIFECYCLE = ["OPEN", "ASSIGNED", "IN_PROGRESS", "RESOLVED", "CLOSED"];

// An Open ticket more than a day old is the one to chase; the escalation
// scheduler bumps it to High after 24h as well.
export function isStale(t) {
  return t.status === "OPEN" && Date.now() - new Date(t.created_at).getTime() > 864e5;
}

export function VendorCell({ t }) {
  if (!t.vendor_name) return <span className="text-sm text-muted-foreground italic">Unassigned</span>;
  return (
    <span className="flex min-w-0 items-center gap-2" title={t.vendor_name}>
      <NameAvatar name={t.vendor_name} />
      <span className="truncate text-sm text-foreground/80">{t.vendor_name}</span>
    </span>
  );
}

function raisedBy(t) {
  return t.raised_by_name || t.raised_by_number || "Unknown";
}

function whereFrom(t) {
  return [t.society_name, t.raised_by_apartment].filter(Boolean).join(" · ");
}

function RaisedByCell({ t }) {
  const where = whereFrom(t);
  return (
    <div className="min-w-0">
      <p className="truncate text-sm text-foreground/90" title={raisedBy(t)}>{raisedBy(t)}</p>
      <p className="truncate text-xs text-muted-foreground" title={where}>{where || "—"}</p>
    </div>
  );
}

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

function buildColumns(onOpen) {
  return [
    {
      id: "ticket",
      header: "Ticket",
      accessorFn: (t) => t.category || "",
      sortingFn: "text",
      cell: ({ row }) => (
        <>
          <TicketRowButton t={row.original} onOpen={onOpen} />
          <TicketTitle t={row.original} />
        </>
      ),
      meta: { className: "w-[36%]" },
    },
    {
      id: "raised_by",
      header: "Raised by",
      accessorFn: (t) => raisedBy(t).toLowerCase(),
      sortingFn: "text",
      cell: ({ row }) => <RaisedByCell t={row.original} />,
    },
    {
      id: "vendor",
      header: "Vendor",
      accessorFn: (t) => (t.vendor_name || "").toLowerCase(),
      sortingFn: "text",
      cell: ({ row }) => <VendorCell t={row.original} />,
      meta: { className: "hidden @4xl/tickets:table-cell" },
    },
    {
      id: "status",
      header: "Status",
      accessorFn: (t) => LIFECYCLE.indexOf(t.status),
      sortDescFirst: false, // Open first: lifecycle order
      cell: ({ row }) => <TicketStatusBadge status={row.original.status} />,
      meta: { className: "w-32" },
    },
    {
      id: "created",
      header: "Raised",
      accessorFn: (t) => new Date(t.created_at).getTime() || 0,
      sortDescFirst: true,
      cell: ({ row }) => <Age t={row.original} className="text-xs" />,
      meta: { className: "w-28", align: "right" },
    },
    {
      id: "open",
      header: () => <span className="sr-only">Open</span>,
      enableSorting: false,
      cell: () => (
        <ChevronRight
          className="size-4 text-muted-foreground/50 transition-transform group-hover:translate-x-0.5 group-hover:text-muted-foreground"
          aria-hidden="true"
        />
      ),
      meta: { className: "w-10 pl-0" },
    },
  ];
}

function TicketsList({ rows, onOpen }) {
  return (
    <ul className="divide-y">
      {rows.map((t) => {
        const where = whereFrom(t);
        return (
          <li key={t.id} className="relative flex items-start gap-3 px-5 py-3.5 transition-colors hover:bg-muted/50">
            <TicketRowButton t={t} onOpen={onOpen} />
            <div className="min-w-0 flex-1">
              <TicketTitle t={t} />
              <p className="mt-1 truncate text-xs text-muted-foreground">
                {raisedBy(t)}{where ? ` · ${where}` : ""} · <Age t={t} className="text-xs" />
              </p>
            </div>
            <TicketStatusBadge status={t.status} />
          </li>
        );
      })}
    </ul>
  );
}

/**
 * @param {object[]} tickets   already filtered
 * @param {number}   pageSize  0 = show every row, no pager
 * @param {boolean}  sortable  column headers sort the rows
 * @param {any}      resetKey  change it with the filter to jump back to page 1
 */
export function AdminTicketsTable({ tickets, onOpen, pageSize = 0, sortable = true, resetKey }) {
  const columns = React.useMemo(() => {
    const cols = buildColumns(onOpen);
    return sortable ? cols : cols.map((c) => ({ ...c, enableSorting: false }));
  }, [onOpen, sortable]);

  const table = useDataTable({
    data: tickets,
    columns,
    getRowId: (t) => String(t.id),
    pageSize,
    resetKey,
  });
  const rows = table.getRowModel().rows.map((r) => r.original);

  return (
    <div className="@container/tickets">
      <div className="hidden @xl/tickets:block">
        <DataTable table={table} rowClassName="group relative" />
      </div>
      <div className="@xl/tickets:hidden">
        <TicketsList rows={rows} onOpen={onOpen} />
      </div>
      {pageSize > 0 && <DataTablePagination table={table} noun={["ticket", "tickets"]} />}
    </div>
  );
}
