/**
 * DataTable.jsx: a sortable, paged table on TanStack Table + the shadcn Table.
 *
 *   const table = useDataTable({ data: rows, columns, initialSorting: [{ id: "created", desc: true }], pageSize: 15 });
 *   <DataTable table={table} rowClassName="group relative" />
 *   <DataTablePagination table={table} noun={["ticket", "tickets"]} />
 *
 * Filtering stays with the page: pass already-filtered `data` and a `resetKey`
 * that changes with the filter, so the table jumps back to page 1. A plain data
 * refresh (a background poll) keeps the reader on the page they were on.
 *
 * Column `meta` (all optional):
 *   className        on both the header and the body cell, e.g. "hidden @3xl/t:table-cell w-32"
 *   headerClassName  header cell only
 *   cellClassName    body cell only
 *   align            "right" puts the sort control and cell content on the right
 *
 * On a narrow container a page can render its own list instead of <DataTable>
 * from `table.getRowModel().rows`, so sorting and paging still apply.
 */

import * as React from "react";
import {
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, ChevronsUpDown } from "lucide-react";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export function useDataTable({ data, columns, initialSorting = [], pageSize = 0, getRowId, resetKey }) {
  const [sorting, setSorting] = React.useState(initialSorting);
  const [pagination, setPagination] = React.useState({ pageIndex: 0, pageSize: pageSize || 10 });

  const table = useReactTable({
    data,
    columns,
    getRowId,
    state: pageSize ? { sorting, pagination } : { sorting },
    onSortingChange: setSorting,
    onPaginationChange: setPagination,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    ...(pageSize ? { getPaginationRowModel: getPaginationRowModel() } : {}),
    // Polled data is a new array every time; TanStack would treat that as a
    // reason to jump back to page 1. Reset only on a real filter change below.
    autoResetPageIndex: false,
  });

  // New filter or sort order → back to the first page.
  React.useEffect(() => {
    setPagination((p) => (p.pageIndex === 0 ? p : { ...p, pageIndex: 0 }));
  }, [resetKey, sorting]);

  // A refresh that leaves fewer rows can strand the reader past the last page.
  const pageCount = pageSize ? Math.max(1, Math.ceil(data.length / pageSize)) : 1;
  React.useEffect(() => {
    setPagination((p) => (p.pageIndex < pageCount ? p : { ...p, pageIndex: pageCount - 1 }));
  }, [pageCount]);

  return table;
}

function SortHeader({ header }) {
  const column = header.column;
  const sorted = column.getIsSorted();
  const right = column.columnDef.meta?.align === "right";
  const Icon = sorted === "asc" ? ArrowUp : sorted === "desc" ? ArrowDown : ChevronsUpDown;

  return (
    <button
      type="button"
      onClick={column.getToggleSortingHandler()}
      className={cn(
        "inline-flex h-7 items-center gap-1 rounded-md px-2 font-medium whitespace-nowrap transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
        right ? "-mr-2 ml-auto flex-row-reverse" : "-ml-2",
        sorted && "text-foreground",
      )}
    >
      {flexRender(column.columnDef.header, header.getContext())}
      <Icon className={cn("size-3.5", !sorted && "opacity-40")} aria-hidden="true" />
    </button>
  );
}

function ariaSort(column) {
  if (!column.getCanSort()) return undefined;
  const s = column.getIsSorted();
  return s === "asc" ? "ascending" : s === "desc" ? "descending" : "none";
}

export function DataTable({ table, className, rowClassName }) {
  return (
    <Table className={cn("table-fixed", className)}>
      <TableHeader>
        {table.getHeaderGroups().map((group) => (
          <TableRow key={group.id} className="bg-muted/50 hover:bg-muted/50">
            {group.headers.map((header) => {
              const meta = header.column.columnDef.meta || {};
              return (
                <TableHead
                  key={header.id}
                  aria-sort={ariaSort(header.column)}
                  className={cn(
                    "text-xs font-medium text-muted-foreground first:pl-6 last:pr-6",
                    meta.align === "right" && "text-right",
                    meta.className,
                    meta.headerClassName,
                  )}
                >
                  {header.isPlaceholder ? null : header.column.getCanSort() ? (
                    <div className="flex"><SortHeader header={header} /></div>
                  ) : (
                    flexRender(header.column.columnDef.header, header.getContext())
                  )}
                </TableHead>
              );
            })}
          </TableRow>
        ))}
      </TableHeader>
      <TableBody>
        {table.getRowModel().rows.map((row) => (
          <TableRow
            key={row.id}
            className={typeof rowClassName === "function" ? rowClassName(row.original) : rowClassName}
          >
            {row.getVisibleCells().map((cell) => {
              const meta = cell.column.columnDef.meta || {};
              return (
                <TableCell
                  key={cell.id}
                  className={cn(
                    "py-3 first:pl-6 last:pr-6",
                    meta.align === "right" && "text-right",
                    meta.className,
                    meta.cellClassName,
                  )}
                >
                  {flexRender(cell.column.columnDef.cell, cell.getContext())}
                </TableCell>
              );
            })}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

/** "16–30 of 84 tickets" plus previous / next. */
export function DataTablePagination({ table, noun = ["row", "rows"], className }) {
  const { pageIndex, pageSize } = table.getState().pagination;
  const total = table.getPrePaginationRowModel().rows.length;
  const pageCount = table.getPageCount();
  const from = total ? pageIndex * pageSize + 1 : 0;
  const to = Math.min(total, (pageIndex + 1) * pageSize);

  return (
    <div className={cn("flex items-center justify-between gap-3 border-t px-4 py-3 text-xs text-muted-foreground sm:px-6", className)}>
      <span aria-live="polite" className="tabular-nums">
        {pageCount > 1 ? `${from}–${to} of ${total}` : total} {total === 1 ? noun[0] : noun[1]}
      </span>
      {pageCount > 1 && (
        <div className="flex items-center gap-1.5">
          <span className="mr-1 hidden tabular-nums sm:inline">Page {pageIndex + 1} of {pageCount}</span>
          <Button
            variant="outline"
            size="icon-sm"
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage()}
            aria-label="Previous page"
          >
            <ChevronLeft aria-hidden="true" />
          </Button>
          <Button
            variant="outline"
            size="icon-sm"
            onClick={() => table.nextPage()}
            disabled={!table.getCanNextPage()}
            aria-label="Next page"
          >
            <ChevronRight aria-hidden="true" />
          </Button>
        </div>
      )}
    </div>
  );
}
