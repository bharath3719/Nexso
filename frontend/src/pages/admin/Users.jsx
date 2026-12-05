/**
 * Users.jsx (Nexso Admin)
 * ────────────────────────
 * Everyone the platform knows through WhatsApp (the latest 200). A lookup, not
 * an editor: search, sort, page. Society names come from the onboarding list,
 * since /api/users carries only the id.
 */

import * as React from "react";
import { Search, SearchX, Users as UsersIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { DataTable, DataTablePagination, useDataTable } from "@/components/blocks/DataTable";
import { EmptyState } from "@/components/blocks/EmptyState";
import { NameAvatar } from "@/components/blocks/NameAvatar";
import { PageHeader } from "@/components/blocks/PageHeader";
import { ErrorBanner } from "@/components/shared/ErrorBanner";
import { useJsonData } from "@/hooks/useJsonData";
import { formatDateShort } from "@/utils/formatDate";


const PAGE_SIZE = 20;

const userName = (u) => u.name || u.full_name || u.user_name || "";

const titleCase = (s) => String(s || "").toLowerCase().replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

function RolePill({ role }) {
  if (!role) return <span className="text-muted-foreground">—</span>;
  return (
    <span className="inline-flex rounded-full bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground ring-1 ring-brand-navy/10 ring-inset">
      {titleCase(role)}
    </span>
  );
}

function NameCell({ u }) {
  const name = userName(u);
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <NameAvatar name={name} />
      <span className={name ? "truncate font-medium text-foreground" : "truncate text-muted-foreground italic"}>
        {name || "No name yet"}
      </span>
    </span>
  );
}

function buildColumns(societyName) {
  return [
    {
      id: "name",
      header: "Name",
      accessorFn: (u) => userName(u).toLowerCase(),
      sortingFn: "text",
      cell: ({ row }) => <NameCell u={row.original} />,
      meta: { className: "w-[26%]" },
    },
    {
      id: "whatsapp",
      header: "WhatsApp",
      accessorFn: (u) => u.whatsapp_number || "",
      cell: ({ getValue }) => <span className="text-sm text-foreground/80 tabular-nums">{getValue() || "—"}</span>,
      meta: { className: "w-40" },
    },
    {
      id: "role",
      header: "Role",
      accessorFn: (u) => u.role || "",
      sortingFn: "text",
      cell: ({ getValue }) => <RolePill role={getValue()} />,
      meta: { className: "hidden w-28 @3xl/users:table-cell" },
    },
    {
      id: "society",
      header: "Society",
      accessorFn: (u) => societyName(u.society_id).toLowerCase(),
      sortingFn: "text",
      cell: ({ row }) => (
        <span className="block truncate text-sm text-foreground/80">{societyName(row.original.society_id) || "—"}</span>
      ),
    },
    {
      id: "apartment",
      header: "Apartment",
      accessorFn: (u) => u.apartment || "",
      sortingFn: "alphanumeric",
      cell: ({ getValue }) => <span className="text-sm text-foreground/80">{getValue() || "—"}</span>,
      meta: { className: "hidden w-28 @4xl/users:table-cell" },
    },
    {
      id: "created",
      header: "Joined",
      accessorFn: (u) => new Date(u.created_at).getTime() || 0,
      sortDescFirst: true,
      cell: ({ row }) => (
        <span className="text-xs text-muted-foreground tabular-nums">{formatDateShort(row.original.created_at)}</span>
      ),
      meta: { className: "w-32", align: "right" },
    },
  ];
}

function UsersList({ rows, societyName }) {
  return (
    <ul className="divide-y">
      {rows.map((u) => {
        const where = [societyName(u.society_id), u.apartment].filter(Boolean).join(" · ");
        return (
          <li key={u.id} className="flex items-center gap-3 px-5 py-3.5">
            <NameAvatar name={userName(u)} className="size-9 text-xs" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-foreground">{userName(u) || "No name yet"}</p>
              <p className="truncate text-xs text-muted-foreground tabular-nums">
                {u.whatsapp_number}{where ? ` · ${where}` : ""}
              </p>
            </div>
            <RolePill role={u.role} />
          </li>
        );
      })}
    </ul>
  );
}

function ListSkeleton() {
  return (
    <div className="divide-y">
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i} className="flex items-center gap-3 px-6 py-3.5">
          <Skeleton className="size-7 rounded-full" />
          <Skeleton className="h-4 w-40" />
          <Skeleton className="ml-auto h-4 w-24" />
        </div>
      ))}
    </div>
  );
}

export function UsersPage() {
  const { loading, data, error, refetch } = useJsonData("/api/users?limit=200");
  const { data: socData } = useJsonData("/api/onboarding/societies");
  const [query, setQuery] = React.useState("");

  const users = React.useMemo(() => data?.users || [], [data]);
  const societyName = React.useMemo(() => {
    const byId = new Map((socData?.societies || []).map((s) => [String(s.id), s.name]));
    return (id) => (id == null ? "" : byId.get(String(id)) || `Society #${id}`);
  }, [socData]);

  const q = query.trim().toLowerCase();
  const visible = React.useMemo(() => {
    if (!q) return users;
    return users.filter((u) =>
      [userName(u), u.whatsapp_number, u.role, u.apartment, societyName(u.society_id)]
        .filter(Boolean).join(" ").toLowerCase().includes(q));
  }, [users, q, societyName]);

  const columns = React.useMemo(() => buildColumns(societyName), [societyName]);
  const table = useDataTable({
    data: visible,
    columns,
    getRowId: (u) => String(u.id),
    initialSorting: [{ id: "created", desc: true }],
    pageSize: PAGE_SIZE,
    resetKey: q,
  });
  const rows = table.getRowModel().rows.map((r) => r.original);

  let body;
  if (loading && !data) {
    body = <ListSkeleton />;
  } else if (users.length === 0) {
    body = (
      <EmptyState icon={UsersIcon} title="No users yet">
        People appear here once they message the society's WhatsApp number.
      </EmptyState>
    );
  } else if (visible.length === 0) {
    body = (
      <EmptyState icon={SearchX} title={`Nothing matches “${query.trim()}”`}>
        <Button variant="link" size="sm" className="h-auto p-0" onClick={() => setQuery("")}>Clear search</Button>
      </EmptyState>
    );
  } else {
    body = (
      <div className="@container/users">
        <div className="hidden @xl/users:block"><DataTable table={table} /></div>
        <div className="@xl/users:hidden"><UsersList rows={rows} societyName={societyName} /></div>
        <DataTablePagination table={table} noun={["user", "users"]} />
      </div>
    );
  }

  return (
    <div className="@container/page mx-auto flex w-full max-w-7xl flex-col gap-6">
      <PageHeader
        title="Users"
        description="Everyone the platform knows through WhatsApp, with their number and apartment. A lookup only; residents are edited from their society."
      />

      <ErrorBanner message={error} onRetry={refetch} />

      <Card className="gap-0 overflow-hidden py-0">
        <div className="border-b p-4">
          <div className="relative @3xl/page:w-80">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, number, society"
              aria-label="Search users"
              className="pl-8"
            />
          </div>
        </div>
        <CardContent className="px-0">{body}</CardContent>
      </Card>
    </div>
  );
}
