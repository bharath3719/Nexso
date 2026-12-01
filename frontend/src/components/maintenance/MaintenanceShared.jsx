/**
 * MaintenanceShared.jsx
 * ──────────────────────
 * Helpers and building blocks shared by the secretary Maintenance page and the
 * admin Maintenance page (admin/Maintenance.jsx, still on Fluent).
 *
 * The UI pieces are on the new design system. Each renders its own `nx-ui`
 * root so it also looks right inside the unmigrated admin page, and the props
 * are unchanged from the Fluent versions: MonthInput / StatusFilterSelect still
 * call `onChange` with an event-shaped `{ target: { value } }`, and
 * MaintenanceConfigBar still calls `onToggle(_, checked)`. Simplify those
 * signatures when the admin page migrates (UI-MIGRATION.md, Phase 4).
 */

import * as React from "react";
import {
  Ban, Bell, CircleAlert, CircleCheck, Clock, Copy, CreditCard, ExternalLink, FileDown,
  LoaderCircle, ReceiptText, RefreshCw, Send, TriangleAlert, Undo2, Wallet,
} from "lucide-react";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { EmptyState } from "@/components/blocks/EmptyState";
import { MonthPicker } from "@/components/blocks/MonthPicker";
import { SimpleSelect } from "@/components/blocks/SimpleSelect";
import { StatCard } from "@/components/blocks/StatCard";
import { formatDateShort as fmtDate } from "@/utils/formatDate";

// ── Helpers ─────────────────────────────────────────────────────────────────

/** This month as "YYYY-MM", in local time (toISOString would give UTC and
 *  roll back a month in the first hours of the 1st in India). */
export function currentMonth() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function fmtINR(val) {
  return Number(val || 0).toLocaleString("en-IN", { minimumFractionDigits: 0 });
}

export function fmtINR2(val) {
  return Number(val || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function computeUpdatedStats(dues) {
  return {
    total:               dues.length,
    paid:                dues.filter((d) => d.status === "PAID").length,
    pending:             dues.filter((d) => d.status === "PENDING").length,
    pendingVerification: dues.filter((d) => d.status === "PENDING_VERIFICATION").length,
    overdue:             dues.filter((d) => d.status === "OVERDUE").length,
    waived:              dues.filter((d) => d.status === "WAIVED").length,
    totalAmount:     dues.reduce((s, d) => s + Number(d.amount || 0), 0),
    collectedAmount: dues.filter((d) => d.status === "PAID").reduce((s, d) => s + Number(d.amount || 0), 0),
  };
}

// ── Expense sheet helpers ───────────────────────────────────────────────────

export function perUnit(totalAmount, count) {
  if (!count || !Number(totalAmount)) return 0;
  return Number(totalAmount) / count;
}

export function toApiItems(items) {
  return items.map((i) => ({ particulars: i.particulars, total_amount: Number(i.total_amount) || 0 }));
}

export function toFormItems(raw, defaults) {
  return (raw?.length ? raw : defaults).map((i) => ({
    particulars:  i.particulars,
    total_amount: i.total_amount ? String(i.total_amount) : "",
  }));
}

export function buildSheetPayload(month, fixedItems, variableItems, interestRate) {
  return {
    month,
    fixed_items:    toApiItems(fixedItems),
    variable_items: toApiItems(variableItems),
    interest_rate:  Number(interestRate) || 21,
  };
}

/** Manages an editable list of expense rows. */
export function useItemList(initialItems) {
  const [items, setItems] = React.useState(initialItems);
  const setItem    = (idx, field, val) => setItems((p) => p.map((it, i) => (i === idx ? { ...it, [field]: val } : it)));
  const removeItem = (idx) => setItems((p) => p.filter((_, i) => i !== idx));
  const addItem    = () => setItems((p) => [...p, { particulars: "", total_amount: "" }]);
  return [items, setItems, setItem, removeItem, addItem];
}

// ── Status badge ────────────────────────────────────────────────────────────

export const DUE_STATUS = {
  PENDING:              { label: "Pending",   pill: "bg-amber-50 text-amber-700 ring-amber-600/20",    dot: "bg-amber-500" },
  PENDING_VERIFICATION: { label: "To verify", pill: "bg-violet-50 text-violet-700 ring-violet-600/20", dot: "bg-violet-500" },
  PAID:                 { label: "Paid",      pill: "bg-emerald-50 text-emerald-700 ring-emerald-600/20", dot: "bg-emerald-500" },
  OVERDUE:              { label: "Overdue",   pill: "bg-rose-50 text-rose-700 ring-rose-600/20",       dot: "bg-rose-500" },
  WAIVED:               { label: "Waived",    pill: "bg-slate-100 text-slate-600 ring-slate-500/20",   dot: "bg-slate-400" },
};

export function DueStatusBadge({ status, label }) {
  const s = DUE_STATUS[status] || DUE_STATUS.WAIVED;
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset", s.pill)}>
      <span className={cn("size-1.5 rounded-full", s.dot)} aria-hidden="true" />
      {label || s.label || status}
    </span>
  );
}

// ── Toast ───────────────────────────────────────────────────────────────────

export function Toast({ msg }) {
  if (!msg) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="nx-ui fixed right-4 bottom-4 z-[60] max-w-sm animate-in rounded-lg bg-brand-navy px-4 py-3 text-sm text-white shadow-lg fade-in-0 slide-in-from-bottom-2 sm:right-6 sm:bottom-6"
    >
      {msg}
    </div>
  );
}

export function useShowToast() {
  const [toast, setToast] = React.useState("");
  const timerRef = React.useRef(null);
  React.useEffect(() => () => clearTimeout(timerRef.current), []);
  const showToast = React.useCallback((msg) => {
    setToast(msg);
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setToast(""), 3200);
  }, []);
  return [toast, showToast];
}

export function ErrorBanner({ error }) {
  if (!error) return null;
  return (
    <div role="alert" className="nx-ui flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
      <CircleAlert className="size-4 shrink-0" aria-hidden="true" />
      {error}
    </div>
  );
}

// ── Dues table ──────────────────────────────────────────────────────────────

function PayLink({ url }) {
  const [copied, setCopied] = React.useState(false);
  const timerRef = React.useRef(null);
  React.useEffect(() => () => clearTimeout(timerRef.current), []);

  const copy = () => {
    navigator.clipboard.writeText(url).then(() => {
      setCopied(true);
      clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setCopied(false), 2000);
    });
  };

  return (
    <span className="inline-flex items-center">
      <Button variant="link" size="sm" className="h-7 px-1 text-xs" asChild>
        <a href={url} target="_blank" rel="noopener noreferrer" title="Open the resident's payment link in a new tab">
          Pay link <ExternalLink className="size-3" aria-hidden="true" />
        </a>
      </Button>
      <Button
        variant="ghost"
        size="icon-xs"
        onClick={copy}
        className={cn("text-muted-foreground", copied && "text-emerald-600")}
        aria-label={copied ? "Copied" : "Copy payment link"}
        title={copied ? "Copied!" : "Copy payment link"}
      >
        {copied ? <CircleCheck /> : <Copy />}
      </Button>
    </span>
  );
}

function RejectDialog({ open, onOpenChange, onConfirm, busy }) {
  const [reason, setReason] = React.useState("Not found in bank statement");
  React.useEffect(() => { if (open) setReason("Not found in bank statement"); }, [open]);
  return (
    <Dialog open={open} onOpenChange={(o) => !busy && onOpenChange(o)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Payment not found?</DialogTitle>
          <DialogDescription>
            The due goes back to Pending, the reason is saved in its notes, and the resident is told what happened.
          </DialogDescription>
        </DialogHeader>
        <Textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3} className="min-h-20" aria-label="Reason" autoFocus />
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>Cancel</Button>
          <Button onClick={() => onConfirm(reason)} disabled={busy}>
            {busy && <LoaderCircle className="animate-spin" />}
            Mark not found
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function DueRow({ due, onUpdate, onDownloadPdf, onVerify, onReject }) {
  const [paymentRef,  setPaymentRef]  = React.useState(due.payment_reference || "");
  const [saving,      setSaving]      = React.useState(false);
  const [downloading, setDownloading] = React.useState(false);
  const [rejectOpen,  setRejectOpen]  = React.useState(false);

  React.useEffect(() => {
    setPaymentRef(due.payment_reference || "");
  }, [due.id, due.payment_reference]);

  const run = async (fn) => {
    setSaving(true);
    try { await fn(); } finally { setSaving(false); }
  };

  const downloadPdf = async () => {
    if (!onDownloadPdf) return;
    setDownloading(true);
    try { await onDownloadPdf(due); } finally { setDownloading(false); }
  };

  const markPaid = () => run(() => onUpdate(due.id, { status: "PAID", payment_reference: paymentRef || null }));
  const waive    = () => run(() => onUpdate(due.id, { status: "WAIVED" }));
  const undo     = () => run(() => onUpdate(due.id, { status: "PENDING" }));
  const verify   = () => run(() => onVerify(due.id));
  const reject   = async (reason) => {
    await run(() => onReject(due.id, reason));
    setRejectOpen(false);
  };

  // Resident paid by UPI and declared a UTR — the secretary matches it against
  // the bank statement before it counts as collected.
  const isToVerify = due.status === "PENDING_VERIFICATION";
  const isPending  = due.status === "PENDING" || due.status === "OVERDUE";
  const isDone     = due.status === "PAID"    || due.status === "WAIVED";

  return (
    <TableRow className="align-top">
      <TableCell className="py-3 pl-6">
        <p className="font-medium text-foreground">{due.resident_name}</p>
        {due.resident_phone && <p className="text-xs text-muted-foreground tabular-nums">{due.resident_phone}</p>}
      </TableCell>
      <TableCell className="py-3 text-foreground/80">
        {due.tower_name ? `${due.tower_name} · ` : ""}{due.unit_number || "—"}
      </TableCell>
      <TableCell className="py-3 text-right font-semibold text-foreground tabular-nums">₹{fmtINR(due.amount)}</TableCell>
      <TableCell className="py-3 text-foreground/80 tabular-nums">{fmtDate(due.due_date)}</TableCell>
      <TableCell className="py-3 whitespace-normal">
        <DueStatusBadge status={due.status} />
        {due.reminder_sent_at && (
          <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
            <Bell className="size-3" aria-hidden="true" /> Reminded {fmtDate(due.reminder_sent_at)}
          </p>
        )}
        {due.status === "PAID" && due.payment_date && (
          <p className="mt-1 text-xs text-muted-foreground">
            Paid {fmtDate(due.payment_date)}{due.payment_reference ? ` · ${due.payment_reference}` : ""}
          </p>
        )}
        {isToVerify && due.claimed_utr && (
          <p className="mt-1 text-xs text-violet-700">
            Resident reported UTR <strong className="font-mono font-semibold">{due.claimed_utr}</strong>
            {due.claimed_at ? ` · ${fmtDate(due.claimed_at)}` : ""}
          </p>
        )}
      </TableCell>
      <TableCell className="py-3 pr-6">
        <div className="flex flex-wrap items-center justify-end gap-1.5">
          {isToVerify && (
            <>
              <Button size="sm" className="bg-emerald-600 hover:bg-emerald-600/90" onClick={verify} disabled={saving}>
                {saving ? <LoaderCircle className="animate-spin" /> : <CircleCheck />}
                Confirm received
              </Button>
              <Button size="sm" variant="outline" onClick={() => setRejectOpen(true)} disabled={saving}>Not found</Button>
            </>
          )}
          {isPending && due.payment_link && <PayLink url={due.payment_link} />}
          {isPending && (
            <>
              <Input
                className="h-8 w-32 text-xs"
                placeholder="Ref / UTR"
                aria-label={`Payment reference for ${due.resident_name}`}
                value={paymentRef}
                onChange={(e) => setPaymentRef(e.target.value)}
              />
              <Button size="sm" onClick={markPaid} disabled={saving}>
                {saving && <LoaderCircle className="animate-spin" />}
                Mark paid
              </Button>
              <Button size="sm" variant="ghost" className="text-muted-foreground" onClick={waive} disabled={saving}>Waive</Button>
            </>
          )}
          {isDone && (
            <Button size="sm" variant="ghost" className="text-muted-foreground" onClick={undo} disabled={saving}>
              {saving ? <LoaderCircle className="animate-spin" /> : <Undo2 />}
              Undo
            </Button>
          )}
          {onDownloadPdf && (
            <Button
              size="icon-sm"
              variant="ghost"
              className="text-muted-foreground"
              onClick={downloadPdf}
              disabled={downloading}
              aria-label={`Download invoice PDF for ${due.resident_name}`}
              title="Download PDF invoice"
            >
              {downloading ? <LoaderCircle className="animate-spin" /> : <FileDown />}
            </Button>
          )}
        </div>
        <RejectDialog open={rejectOpen} onOpenChange={setRejectOpen} onConfirm={reject} busy={saving} />
      </TableCell>
    </TableRow>
  );
}

export function StatsGrid({ stats }) {
  if (!stats) return null;
  return (
    <div className="nx-ui @container">
      <div className="grid grid-cols-2 gap-3 @2xl:grid-cols-3 @5xl:grid-cols-6">
        <StatCard icon={Wallet}      tone="navy"    label="Total due" value={`₹${fmtINR(stats.totalAmount)}`} />
        <StatCard icon={CircleCheck} tone="emerald" label="Collected" value={`₹${fmtINR(stats.collectedAmount)}`} />
        <StatCard icon={Clock}       tone="amber"   label="Pending"   value={stats.pending} />
        {stats.pendingVerification > 0 && (
          <StatCard icon={ReceiptText} tone="violet" label="To verify" value={stats.pendingVerification} />
        )}
        <StatCard icon={TriangleAlert} tone="rose"  label="Overdue"   value={stats.overdue} />
        <StatCard icon={Ban}           tone="slate" label="Waived"    value={stats.waived} />
      </div>
    </div>
  );
}

export function DuesTable({ loading, dues, emptyMsg, onUpdate, onDownloadPdf, onVerify, onReject }) {
  const head = "text-xs font-medium text-muted-foreground";
  return (
    <Card className="nx-ui gap-0 overflow-hidden py-0">
      {loading && dues.length === 0 ? (
        <div className="divide-y">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="flex items-center gap-4 px-6 py-4">
              <div className="flex-1 space-y-2"><Skeleton className="h-4 w-40" /><Skeleton className="h-3 w-24" /></div>
              <Skeleton className="h-4 w-16" />
              <Skeleton className="h-5 w-20 rounded-full" />
              <Skeleton className="h-8 w-28" />
            </div>
          ))}
        </div>
      ) : dues.length === 0 ? (
        <EmptyState icon={CreditCard} title="No dues">{emptyMsg}</EmptyState>
      ) : (
        <div className={cn("overflow-x-auto transition-opacity", loading && "opacity-60")}>
          <Table className="min-w-[56rem]">
            <TableHeader>
              <TableRow className="bg-muted/50 hover:bg-muted/50">
                <TableHead className={cn(head, "pl-6")}>Resident</TableHead>
                <TableHead className={head}>Unit</TableHead>
                <TableHead className={cn(head, "text-right")}>Amount</TableHead>
                <TableHead className={head}>Due date</TableHead>
                <TableHead className={head}>Status</TableHead>
                <TableHead className={cn(head, "pr-6 text-right")}>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {dues.map((due) => (
                <DueRow key={due.id} due={due} onUpdate={onUpdate} onDownloadPdf={onDownloadPdf} onVerify={onVerify} onReject={onReject} />
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </Card>
  );
}

// ── Controls ────────────────────────────────────────────────────────────────

export function MonthInput({ value, onChange }) {
  return (
    <span className="nx-ui inline-flex">
      <MonthPicker value={value} onChange={(v) => onChange({ target: { value: v } })} className="h-8" />
    </span>
  );
}

const STATUS_FILTER_OPTIONS = [
  { value: "ALL",                  label: "All statuses" },
  { value: "PENDING",              label: "Pending" },
  { value: "PENDING_VERIFICATION", label: "Awaiting verification" },
  { value: "PAID",                 label: "Paid" },
  { value: "OVERDUE",              label: "Overdue" },
  { value: "WAIVED",               label: "Waived" },
];

export function StatusFilterSelect({ value, onChange }) {
  return (
    <span className="nx-ui inline-flex">
      <SimpleSelect
        value={value}
        onValueChange={(v) => onChange({ target: { value: v } })}
        options={STATUS_FILTER_OPTIONS}
        size="sm"
        aria-label="Filter by status"
        className="w-48"
      />
    </span>
  );
}

export function GenerateDuesButtons({ generating, reminding, isOff, dues, onGenerate, onRemind, generateTitle }) {
  const canRemind = dues.some((d) => d.status === "PENDING" || d.status === "OVERDUE");
  return (
    <span className="nx-ui inline-flex flex-wrap gap-2">
      <Button size="sm" onClick={onGenerate} disabled={generating || isOff} title={generateTitle}>
        {generating ? <LoaderCircle className="animate-spin" /> : <RefreshCw />}
        {generating ? "Generating…" : "Generate dues"}
      </Button>
      <Button size="sm" variant="outline" onClick={onRemind} disabled={reminding || isOff || !canRemind}>
        {reminding ? <LoaderCircle className="animate-spin" /> : <Send />}
        {reminding ? "Sending…" : "Send reminders"}
      </Button>
    </span>
  );
}

export async function updateDue({ updateFn, id, payload, setDues, setStats, showToast }) {
  try {
    const data = await updateFn(id, payload);
    setDues((prev) => {
      const next = prev.map((d) => (d.id === id ? { ...d, ...data.due } : d));
      setStats(computeUpdatedStats(next));
      return next;
    });
    showToast(payload.status === "PAID" ? "Marked as paid ✓" : payload.status === "WAIVED" ? "Waived." : "Updated.");
  } catch {
    showToast("Failed to update.");
  }
}

/**
 * The UPI ID is one-time setup, not a per-visit control, so this bar only
 * *reports* it — editing happens in UpiSetupModal, behind `onEditUpi`. An
 * always-editable text box next to a Save button invited exactly the accidental
 * blank saves this replaces.
 */
export function MaintenanceConfigBar({ enabled, isOff, offText, onText, savingCfg, upiId, onToggle, onEditUpi }) {
  return (
    <Card className="nx-ui gap-0 py-0">
      <div className="flex items-start justify-between gap-4 px-5 py-4">
        <div className="grid gap-1">
          <label htmlFor="maint-collection" className="text-sm font-semibold text-foreground">Maintenance collection</label>
          <p className={cn("text-sm", isOff ? "text-amber-700" : "text-muted-foreground")}>{isOff ? offText : onText}</p>
        </div>
        <Switch
          id="maint-collection"
          checked={!!enabled}
          onCheckedChange={(checked) => onToggle(undefined, checked)}
          disabled={savingCfg}
          className="mt-0.5"
        />
      </div>
      {onEditUpi && (
        <div className={cn("flex flex-wrap items-center gap-x-3 gap-y-2 border-t px-5 py-3 text-sm", !upiId && "bg-amber-50/60")}>
          {upiId ? (
            <>
              <CreditCard className="size-4 text-muted-foreground" aria-hidden="true" />
              <span className="text-muted-foreground">
                Collecting to <strong className="font-mono font-medium text-foreground">{upiId}</strong>
              </span>
              <Button size="xs" variant="outline" onClick={onEditUpi} disabled={savingCfg}>Change</Button>
            </>
          ) : (
            <>
              <TriangleAlert className="size-4 text-amber-600" aria-hidden="true" />
              <span className="text-amber-800">No UPI ID set, so residents can't pay online.</span>
              <Button size="xs" onClick={onEditUpi} disabled={savingCfg}>Set up</Button>
            </>
          )}
        </div>
      )}
    </Card>
  );
}
