/**
 * ResidentBilling.jsx
 * ────────────────────
 * The resident's maintenance dues: what's owed, what's being confirmed, and a
 * history of receipts. "Pay now" opens the due's payment link (UPI pay page or
 * Razorpay, whichever rail the society uses); "Receipt" downloads the bill PDF.
 */

import * as React from "react";
import {
  CircleCheck, Download, ExternalLink, Hourglass, LoaderCircle, ReceiptIndianRupee,
  ReceiptText, TriangleAlert,
} from "lucide-react";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState } from "@/components/blocks/EmptyState";
import { PageHeader } from "@/components/blocks/PageHeader";
import { StatCard } from "@/components/blocks/StatCard";
import { DueStatusBadge, Toast, useShowToast } from "@/components/maintenance/MaintenanceShared";
import { ErrorBanner, getErrMsg } from "@/components/shared/ErrorBanner";
import { api } from "@/services/api";
import { formatDateShort, formatINR, formatMonth, formatRupees } from "@/utils/formatDate";

// The secretary-side badge says "To verify"; from the resident's side the
// society is confirming a payment they've already made.
const RESIDENT_LABELS = { PENDING_VERIFICATION: "Confirming" };

const isSettled = (d) => d.status === "PAID" || d.status === "WAIVED";

/** The line under the month: when it's due, when it was paid, or the UTR being checked. */
function DueNote({ due }) {
  if (due.status === "OVERDUE") {
    return <span className="font-medium text-rose-700">Was due {formatDateShort(due.due_date)}</span>;
  }
  if (due.status === "PENDING" && due.due_date) return <>Due {formatDateShort(due.due_date)}</>;
  if (isSettled(due) && due.payment_date) {
    return <>Paid {formatDateShort(due.payment_date)}{due.payment_reference && ` · Ref ${due.payment_reference}`}</>;
  }
  if (due.status === "PENDING_VERIFICATION") {
    return <>Awaiting confirmation{due.claimed_utr && ` · UTR ${due.claimed_utr}`}</>;
  }
  return null;
}

function DueActions({ due, onDownload, downloading }) {
  const canPay = due.payment_link && !isSettled(due) && due.status !== "PENDING_VERIFICATION";
  const hasReceipt = isSettled(due) || due.invoice_number;
  const busy = downloading === due.id;

  return (
    <div className="flex items-center justify-end gap-2">
      {hasReceipt && (
        <Button variant="outline" size="sm" onClick={() => onDownload(due)} disabled={busy}>
          {busy ? <LoaderCircle className="animate-spin" /> : <Download aria-hidden="true" />}
          {isSettled(due) ? "Receipt" : "Bill"}
        </Button>
      )}
      {canPay && (
        <Button size="sm" asChild>
          <a href={due.payment_link} target="_blank" rel="noreferrer">
            Pay now
            <ExternalLink aria-hidden="true" />
          </a>
        </Button>
      )}
    </div>
  );
}

// ── Dues list ───────────────────────────────────────────────────────────────

function DuesList({ dues, onDownload, downloading }) {
  return (
    <div className="@container/dues">
      {/* wide card: table */}
      <div className="hidden @2xl/dues:block">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50 hover:bg-muted/50">
              <TableHead className="pl-5 text-xs font-medium text-muted-foreground">Month</TableHead>
              <TableHead className="text-xs font-medium text-muted-foreground">Invoice</TableHead>
              <TableHead className="text-xs font-medium text-muted-foreground">Status</TableHead>
              <TableHead className="text-right text-xs font-medium text-muted-foreground">Amount</TableHead>
              <TableHead className="pr-5"><span className="sr-only">Actions</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {dues.map((due) => (
              <TableRow key={due.id} className={cn(due.status === "OVERDUE" && "bg-rose-50/40")}>
                <TableCell className="py-3 pl-5">
                  <div className="font-medium text-foreground">{formatMonth(due.due_month)}</div>
                  <div className="mt-0.5 text-xs text-muted-foreground"><DueNote due={due} /></div>
                </TableCell>
                <TableCell className="font-mono text-xs text-muted-foreground">
                  {due.invoice_number ? `#${due.invoice_number}` : "—"}
                </TableCell>
                <TableCell>
                  <DueStatusBadge status={due.status} label={RESIDENT_LABELS[due.status]} />
                </TableCell>
                <TableCell className={cn("text-right font-semibold tabular-nums", due.status === "OVERDUE" ? "text-rose-700" : "text-foreground")}>
                  {formatINR(due.amount)}
                </TableCell>
                <TableCell className="pr-5">
                  <DueActions due={due} onDownload={onDownload} downloading={downloading} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* narrow card: stacked list */}
      <ul className="divide-y @2xl/dues:hidden">
        {dues.map((due) => (
          <li key={due.id} className={cn("px-4 py-4", due.status === "OVERDUE" && "bg-rose-50/40")}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="font-medium text-foreground">{formatMonth(due.due_month)}</div>
                <div className="mt-0.5 text-xs text-muted-foreground"><DueNote due={due} /></div>
              </div>
              <div className={cn("shrink-0 text-right font-semibold tabular-nums", due.status === "OVERDUE" ? "text-rose-700" : "text-foreground")}>
                {formatINR(due.amount)}
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <DueStatusBadge status={due.status} label={RESIDENT_LABELS[due.status]} />
              {due.invoice_number && (
                <span className="font-mono text-xs text-muted-foreground">#{due.invoice_number}</span>
              )}
              <div className="ml-auto">
                <DueActions due={due} onDownload={onDownload} downloading={downloading} />
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ListSkeleton() {
  return (
    <div className="divide-y">
      {Array.from({ length: 3 }, (_, i) => (
        <div key={i} className="flex items-center gap-4 px-5 py-4">
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-3 w-24" />
          </div>
          <Skeleton className="h-5 w-20 rounded-full" />
          <Skeleton className="h-4 w-20" />
        </div>
      ))}
    </div>
  );
}

// ── Page ────────────────────────────────────────────────────────────────────

export function ResidentBilling() {
  const [dues, setDues] = React.useState([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [tab, setTab] = React.useState("pending"); // "pending" | "history"
  const [downloading, setDownloading] = React.useState(null);
  const [toast, showToast] = useShowToast();

  const load = React.useCallback(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    api.resident.maintenance.dues()
      .then((d) => { if (!cancelled) { setDues(d.dues || []); setLoading(false); } })
      .catch((err) => { if (!cancelled) { setError(getErrMsg(err, "Could not load dues. Please try again.")); setLoading(false); } });
    return () => { cancelled = true; };
  }, []);

  React.useEffect(() => load(), [load]);

  // Single pass: split into tabs and accumulate the totals/counts the UI needs.
  const summary = React.useMemo(() => {
    const s = {
      pending: [], history: [],
      pendingTotal: 0, pendingCount: 0,
      overdueTotal: 0, overdueCount: 0,
      confirmingTotal: 0, confirmingCount: 0,
      paidCount: 0,
    };
    for (const d of dues) {
      const amount = Number(d.amount || 0);
      if (d.status === "PENDING") { s.pending.push(d); s.pendingTotal += amount; s.pendingCount += 1; }
      else if (d.status === "OVERDUE") { s.pending.push(d); s.overdueTotal += amount; s.overdueCount += 1; }
      // Already paid by the resident, so it stays out of the "you owe" totals,
      // but it belongs in the pending tab until the society confirms it.
      else if (d.status === "PENDING_VERIFICATION") { s.pending.push(d); s.confirmingTotal += amount; s.confirmingCount += 1; }
      else if (d.status === "PAID") { s.history.push(d); s.paidCount += 1; }
      else if (d.status === "WAIVED") { s.history.push(d); }
    }
    return s;
  }, [dues]);

  const handleDownload = React.useCallback(async (due) => {
    setDownloading(due.id);
    try {
      const label = due.invoice_number ? due.invoice_number.replace(/\//g, "-") : due.due_month;
      await api.resident.maintenance.downloadInvoicePdf(due.id, label);
    } catch (err) {
      showToast(getErrMsg(err, "Couldn't download the PDF. Please try again."));
    } finally {
      setDownloading(null);
    }
  }, [showToast]);

  const shownDues = tab === "pending" ? summary.pending : summary.history;
  const firstLoad = loading && dues.length === 0;

  return (
    <div className="nx-ui @container/page mx-auto flex w-full max-w-5xl flex-col gap-6">
      <PageHeader title="My payments" description="Maintenance dues, bills and receipts for your home." />

      <ErrorBanner message={error} onRetry={load} />

      <section
        aria-label="Payment summary"
        className={cn(
          "grid grid-cols-2 gap-3 @lg/page:gap-4",
          summary.confirmingCount > 0 ? "@3xl/page:grid-cols-4" : "@3xl/page:grid-cols-3",
        )}
      >
        <StatCard
          icon={ReceiptIndianRupee}
          tone="amber"
          label="Pending"
          value={formatRupees(summary.pendingTotal)}
          hint={`${summary.pendingCount} due`}
          loading={firstLoad}
        />
        <StatCard
          icon={TriangleAlert}
          tone={summary.overdueTotal > 0 ? "rose" : "slate"}
          label="Overdue"
          value={formatRupees(summary.overdueTotal)}
          hint={`${summary.overdueCount} overdue`}
          loading={firstLoad}
          className={cn(summary.overdueTotal > 0 && "border-rose-200 bg-rose-50/40")}
        />
        {summary.confirmingCount > 0 && (
          <StatCard
            icon={Hourglass}
            tone="violet"
            label="Confirming"
            value={formatRupees(summary.confirmingTotal)}
            hint={`${summary.confirmingCount} awaiting the society`}
            loading={firstLoad}
          />
        )}
        <StatCard
          icon={ReceiptText}
          tone="emerald"
          label="Receipts"
          value={summary.paidCount}
          hint={summary.paidCount === 1 ? "paid month" : "paid months"}
          loading={firstLoad}
          className={cn(summary.confirmingCount === 0 && "col-span-2 @3xl/page:col-span-1")}
        />
      </section>

      <Card className="gap-0 overflow-hidden py-0">
        <div className="border-b px-4 py-3 sm:px-5">
          <Tabs value={tab} onValueChange={setTab}>
            <TabsList aria-label="Which dues to show">
              <TabsTrigger value="pending" className="px-3">
                Pending <span className="text-muted-foreground tabular-nums">({summary.pending.length})</span>
              </TabsTrigger>
              <TabsTrigger value="history" className="px-3">
                History <span className="text-muted-foreground tabular-nums">({summary.history.length})</span>
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        {firstLoad ? (
          <ListSkeleton />
        ) : shownDues.length === 0 ? (
          tab === "pending" ? (
            <EmptyState icon={CircleCheck} title="No pending dues">You're all paid up.</EmptyState>
          ) : (
            <EmptyState icon={ReceiptText} title="No payment history yet">Paid and waived months show up here.</EmptyState>
          )
        ) : (
          <DuesList dues={shownDues} onDownload={handleDownload} downloading={downloading} />
        )}
      </Card>

      <Toast msg={toast} />
    </div>
  );
}
