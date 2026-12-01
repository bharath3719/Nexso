/**
 * SecretaryMaintenance.jsx
 * ─────────────────────────
 * Monthly maintenance: collect dues (generate, remind, mark paid, verify UPI
 * payments), build the expense sheet that bills are made from, see the yearly
 * tally, and close / reopen a month's accounts.
 */

import * as React from "react";
import {
  FileDown, FileText, Lock, LockOpen, LoaderCircle, ReceiptIndianRupee, TableProperties, WalletCards,
} from "lucide-react";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { MonthPicker } from "@/components/blocks/MonthPicker";
import { PageHeader } from "@/components/blocks/PageHeader";
import { SimpleSelect } from "@/components/blocks/SimpleSelect";
import {
  currentMonth, Toast, StatsGrid, DuesTable,
  useShowToast, ErrorBanner, MaintenanceConfigBar,
  GenerateDuesButtons, updateDue, computeUpdatedStats,
} from "@/components/maintenance/MaintenanceShared";
import { UpiSetupModal } from "@/components/maintenance/UpiSetupModal";
import { ExpenseSheetTab } from "@/components/maintenance/ExpenseSheetTab";
import { AccountTallyTab } from "@/components/maintenance/AccountTallyTab";
import { api } from "@/services/api";
import { formatMonth } from "@/utils/formatDate";
// Only for the @media print rule that isolates the invoice preview.
import "@/styles/Maintenance.css";

const inr = (n) => `₹${Number(n || 0).toLocaleString("en-IN")}`;

const STATUS_FILTER_OPTIONS = [
  { value: "ALL",                  label: "All statuses" },
  { value: "PENDING",              label: "Pending" },
  { value: "PENDING_VERIFICATION", label: "Awaiting verification" },
  { value: "PAID",                 label: "Paid" },
  { value: "OVERDUE",              label: "Overdue" },
  { value: "WAIVED",               label: "Waived" },
];

// ── Close / reopen month ────────────────────────────────────────────────────

function CloseMonthDialog({ open, month, stats, onOpenChange, onConfirm, closing }) {
  const [notes, setNotes] = React.useState("");
  React.useEffect(() => { if (open) setNotes(""); }, [open]);

  return (
    <Dialog open={open} onOpenChange={(o) => !closing && onOpenChange(o)}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Close {formatMonth(month)} accounts?</DialogTitle>
          <DialogDescription>Closing locks the month. You can reopen it later; reopening is logged.</DialogDescription>
        </DialogHeader>

        <div className="grid gap-4">
          <ul className="grid gap-1.5 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <li>• All <strong>{stats?.pending || 0} pending</strong> dues will be marked <strong>overdue</strong>.</li>
            <li>• The month is <strong>locked</strong>: no more edits to dues.</li>
            <li>• A closure summary PDF becomes available to download.</li>
            <li>• Arrears carry forward automatically to next month's bills.</li>
          </ul>

          {stats?.pendingVerification > 0 && (
            <p className="rounded-lg border border-violet-200 bg-violet-50 p-4 text-sm text-violet-900">
              <strong>{stats.pendingVerification} payment{stats.pendingVerification > 1 ? "s" : ""} still awaiting verification.</strong>{" "}
              Confirm them against your bank statement first. Once the month is closed you'll have to reopen it to record them.
            </p>
          )}

          {stats && (
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg bg-emerald-50 p-3">
                <p className="text-lg font-semibold text-emerald-700 tabular-nums">{inr(stats.collectedAmount)}</p>
                <p className="text-xs text-muted-foreground">Collected ({stats.paid} dues)</p>
              </div>
              <div className="rounded-lg bg-orange-50 p-3">
                <p className="text-lg font-semibold text-orange-700 tabular-nums">{inr(stats.totalAmount - stats.collectedAmount)}</p>
                <p className="text-xs text-muted-foreground">Pending / overdue ({stats.pending + stats.overdue} dues)</p>
              </div>
            </div>
          )}

          <div className="grid gap-2">
            <Label htmlFor="close-notes">Notes <span className="font-normal text-muted-foreground">(optional)</span></Label>
            <Textarea
              id="close-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Water pump repair deferred to next month"
              className="min-h-16"
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={closing}>Cancel</Button>
          <Button variant="destructive" onClick={() => onConfirm(notes)} disabled={closing}>
            {closing ? <LoaderCircle className="animate-spin" /> : <Lock aria-hidden="true" />}
            {closing ? "Closing…" : "Close month"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ReopenMonthDialog({ open, month, onOpenChange, onConfirm, reopening }) {
  const [reason, setReason] = React.useState("");
  React.useEffect(() => { if (open) setReason(""); }, [open]);

  return (
    <Dialog open={open} onOpenChange={(o) => !reopening && onOpenChange(o)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Reopen {formatMonth(month)}?</DialogTitle>
          <DialogDescription>Reopening lets you edit dues again. It's logged for audit.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-2">
          <Label htmlFor="reopen-reason" className="gap-1">
            Reason for reopening <span className="text-destructive" aria-hidden="true">*</span>
          </Label>
          <Textarea
            id="reopen-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Payment reference was entered incorrectly"
            className="min-h-16"
            autoFocus
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={reopening}>Cancel</Button>
          <Button onClick={() => onConfirm(reason)} disabled={reopening || !reason.trim()}>
            {reopening ? <LoaderCircle className="animate-spin" /> : <LockOpen aria-hidden="true" />}
            {reopening ? "Reopening…" : "Reopen month"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Page ────────────────────────────────────────────────────────────────────

export function SecretaryMaintenance() {
  const [activeTab,    setActiveTab]    = React.useState("dues");
  const [month,        setMonth]        = React.useState(currentMonth());
  const [dues,         setDues]         = React.useState([]);
  const [stats,        setStats]        = React.useState(null);
  const [config,       setConfig]       = React.useState({ maintenance_enabled: true, maintenance_upi_id: "", maintenance_payee_name: "" });
  const [loading,      setLoading]      = React.useState(true);
  const [error,        setError]        = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("ALL");
  const [showUpi,      setShowUpi]      = React.useState(false);
  const [savingCfg,    setSavingCfg]    = React.useState(false);
  const [generating,   setGenerating]   = React.useState(false);
  const [reminding,    setReminding]    = React.useState(false);

  const [closure,     setClosure]     = React.useState(null);
  const [showClose,   setShowClose]   = React.useState(false);
  const [showReopen,  setShowReopen]  = React.useState(false);
  const [closing,     setClosing]     = React.useState(false);
  const [reopening,   setReopening]   = React.useState(false);
  const [downloading, setDownloading] = React.useState(false);

  const [toast, showToast] = useShowToast();
  const requestId = React.useRef(0);

  const load = React.useCallback(async (m = month, sf = statusFilter) => {
    const id = ++requestId.current;
    setLoading(true);
    setError("");
    try {
      const params = { month: m };
      if (sf !== "ALL") params.status = sf;
      const [data, closureData] = await Promise.all([
        api.secretary.maintenance.list(params),
        api.secretary.maintenance.getClosure(m).catch(() => ({ status: "OPEN" })),
      ]);
      if (id !== requestId.current) return;
      setDues(data.dues   || []);
      setStats(data.stats || null);
      setClosure(closureData);
      if (data.config) setConfig(data.config);
    } catch {
      if (id === requestId.current) setError("Failed to load maintenance data.");
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [month, statusFilter]);

  // `load` changes whenever month or filter does, so this one effect covers both.
  React.useEffect(() => { load(); }, [load]);

  const toggleFeature = async (_, checked) => {
    setSavingCfg(true);
    try {
      const data = await api.secretary.maintenance.updateConfig({ maintenance_enabled: checked });
      setConfig((c) => ({ ...c, maintenance_enabled: data.config.maintenance_enabled }));
      showToast(checked ? "Maintenance collection enabled." : "Maintenance collection disabled.");
    } catch {
      showToast("Failed to update setting.");
    } finally {
      setSavingCfg(false);
    }
  };

  const saveUpi = async (payload) => {
    setSavingCfg(true);
    try {
      const data = await api.secretary.maintenance.updateConfig(payload);
      setConfig((c) => ({ ...c, ...data.config }));
      setShowUpi(false);
      showToast(payload.maintenance_upi_id ? "UPI ID saved ✓" : "UPI ID removed.");
    } catch (err) {
      showToast(err?.data?.message || "Failed to save UPI ID.");
    } finally {
      setSavingCfg(false);
    }
  };

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      const data = await api.secretary.maintenance.generate(month);
      showToast(`Generated ${data.created} dues for ${formatMonth(month)}` + (data.skipped ? ` (${data.skipped} already existed)` : ""));
      await load(month, statusFilter);
    } catch {
      showToast("Failed to generate dues.");
    } finally {
      setGenerating(false);
    }
  };

  const handleRemind = async () => {
    setReminding(true);
    try {
      const data = await api.secretary.maintenance.sendReminders(month);
      if (data.total === 0) {
        showToast("No reminders due yet (dues must be within 7 days of due date).");
      } else {
        showToast(`Sent ${data.sent} reminders${data.failed ? ` (${data.failed} failed)` : ""}.`);
      }
      await load(month, statusFilter);
    } catch {
      showToast("Failed to send reminders.");
    } finally {
      setReminding(false);
    }
  };

  const handleCloseMonth = async (notes) => {
    setClosing(true);
    try {
      const data = await api.secretary.maintenance.closeMonth(month, notes);
      setClosure(data.closure);
      setShowClose(false);
      showToast(`${formatMonth(month)} accounts closed.`);
      await load(month, statusFilter);
    } catch (err) {
      showToast(err?.data?.message || "Failed to close month.");
    } finally {
      setClosing(false);
    }
  };

  const handleReopenMonth = async (reason) => {
    setReopening(true);
    try {
      const data = await api.secretary.maintenance.reopenMonth(month, reason);
      setClosure(data.closure);
      setShowReopen(false);
      showToast(`${formatMonth(month)} reopened.`);
    } catch {
      showToast("Failed to reopen month.");
    } finally {
      setReopening(false);
    }
  };

  const handleDownloadRegister = async () => {
    setDownloading(true);
    try {
      await api.secretary.maintenance.downloadCollectionRegister(month);
    } catch {
      showToast("Failed to download collection register.");
    } finally {
      setDownloading(false);
    }
  };

  const handleDownloadInvoicePdf = React.useCallback(async (due) => {
    try {
      await api.secretary.maintenance.downloadInvoicePdf(due.id, `${due.unit_number || due.id}-${month}`);
    } catch {
      showToast("Failed to download invoice PDF.");
    }
  }, [month, showToast]);

  const handleUpdate = React.useCallback(
    (id, payload) => updateDue({ updateFn: api.secretary.maintenance.updateDue, id, payload, setDues, setStats, showToast }),
    [showToast],
  );

  // Confirm / reject a UPI payment the resident reported via their pay link.
  const applyDue = React.useCallback((updated) => {
    setDues((prev) => {
      const next = prev.map((d) => (d.id === updated.id ? { ...d, ...updated } : d));
      setStats(computeUpdatedStats(next));
      return next;
    });
  }, []);

  const handleVerify = React.useCallback(async (id) => {
    try {
      const data = await api.secretary.maintenance.verifyPayment(id);
      applyDue(data.due);
      showToast("Payment confirmed ✓ — resident notified.");
    } catch {
      showToast("Failed to confirm payment.");
    }
  }, [applyDue, showToast]);

  const handleReject = React.useCallback(async (id, reason) => {
    try {
      const data = await api.secretary.maintenance.rejectPayment(id, reason);
      applyDue(data.due);
      showToast("Marked unverified — due is pending again.");
    } catch {
      showToast("Failed to reject payment.");
    }
  }, [applyDue, showToast]);

  const isOff    = !config.maintenance_enabled;
  const isClosed = closure?.status === "CLOSED";

  return (
    <div className="nx-ui @container/page mx-auto flex w-full max-w-7xl flex-col gap-6">
      <PageHeader title="Maintenance" description="Build monthly invoices, generate dues and track collections." />

      <ErrorBanner error={error} />

      <MaintenanceConfigBar
        enabled={config.maintenance_enabled}
        isOff={isOff}
        offText="Off. Residents won't get dues or reminders."
        onText="On. Dues are generated and reminders sent automatically."
        savingCfg={savingCfg}
        upiId={config.maintenance_upi_id}
        onToggle={toggleFeature}
        onEditUpi={() => setShowUpi(true)}
      />

      <Tabs value={activeTab} onValueChange={setActiveTab} className="gap-4">
        <div className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <TabsList>
            <TabsTrigger value="dues" className="px-3"><WalletCards aria-hidden="true" /> Dues collection</TabsTrigger>
            <TabsTrigger value="expense-sheet" className="px-3"><ReceiptIndianRupee aria-hidden="true" /> Expense sheet</TabsTrigger>
            <TabsTrigger value="tally" className="px-3"><TableProperties aria-hidden="true" /> Account tally</TabsTrigger>
          </TabsList>
        </div>

        {activeTab !== "tally" && (
          <div className="flex flex-wrap items-center gap-2">
            <MonthPicker value={month} onChange={setMonth} className="h-8" />
            {closure && (
              <span
                className={cn(
                  "inline-flex h-6 items-center gap-1 rounded-full px-2.5 text-xs font-medium ring-1 ring-inset",
                  isClosed ? "bg-slate-100 text-slate-700 ring-slate-500/20" : "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
                )}
              >
                {isClosed ? <Lock className="size-3" aria-hidden="true" /> : <LockOpen className="size-3" aria-hidden="true" />}
                {isClosed ? "Closed" : "Open"}
              </span>
            )}

            {activeTab === "dues" && (
              <>
                <SimpleSelect
                  value={statusFilter}
                  onValueChange={setStatusFilter}
                  options={STATUS_FILTER_OPTIONS}
                  size="sm"
                  aria-label="Filter by status"
                  className="w-48"
                />
                <div className="flex flex-wrap gap-2 @4xl/page:ml-auto">
                  <GenerateDuesButtons
                    generating={generating} reminding={reminding} isOff={isOff || isClosed} dues={dues}
                    onGenerate={handleGenerate} onRemind={handleRemind}
                    generateTitle={
                      isClosed ? "Month is closed — reopen to generate more dues" :
                      isOff    ? "Turn on maintenance collection first" :
                      "Create dues for all residents (includes expense sheet breakdown if saved)"
                    }
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handleDownloadRegister}
                    disabled={downloading || dues.length === 0}
                    title="Download collection register as PDF"
                  >
                    {downloading ? <LoaderCircle className="animate-spin" /> : <FileDown aria-hidden="true" />}
                    Register PDF
                  </Button>
                  {isClosed ? (
                    <Button size="sm" variant="outline" onClick={() => setShowReopen(true)}>
                      <LockOpen aria-hidden="true" /> Reopen month
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      className="border-destructive/40 text-destructive hover:bg-destructive/5 hover:text-destructive"
                      onClick={() => setShowClose(true)}
                      disabled={dues.length === 0}
                      title={dues.length === 0 ? "Generate dues before closing the month" : "Formally close the accounts for this month"}
                    >
                      <Lock aria-hidden="true" /> Close month
                    </Button>
                  )}
                </div>
              </>
            )}
          </div>
        )}

        <TabsContent value="dues" className="grid gap-4">
          {isClosed && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border bg-slate-50 px-4 py-3 text-sm text-slate-700">
              <Lock className="size-4 shrink-0" aria-hidden="true" />
              <span>Accounts for <strong>{formatMonth(month)}</strong> are closed. Dues can't be edited.</span>
              <div className="flex gap-2 sm:ml-auto">
                <Button size="xs" variant="outline" onClick={() => setShowReopen(true)}>Reopen to make changes</Button>
                <Button
                  size="xs"
                  variant="outline"
                  onClick={() => api.secretary.maintenance.downloadClosurePdf(month).catch(() => showToast("Failed to download."))}
                >
                  <FileText aria-hidden="true" /> Closure PDF
                </Button>
              </div>
            </div>
          )}
          <StatsGrid stats={stats} />
          <DuesTable
            loading={loading}
            dues={dues}
            emptyMsg={isOff
              ? "Maintenance collection is turned off."
              : `No dues for ${formatMonth(month)} yet. Build an expense sheet, then click Generate dues.`}
            onUpdate={handleUpdate}
            onDownloadPdf={handleDownloadInvoicePdf}
            onVerify={handleVerify}
            onReject={handleReject}
          />
        </TabsContent>

        <TabsContent value="expense-sheet">
          {activeTab === "expense-sheet" && <ExpenseSheetTab month={month} showToast={showToast} />}
        </TabsContent>
        <TabsContent value="tally">
          {activeTab === "tally" && <AccountTallyTab showToast={showToast} />}
        </TabsContent>
      </Tabs>

      <CloseMonthDialog
        open={showClose} month={month} stats={stats}
        onOpenChange={setShowClose} onConfirm={handleCloseMonth} closing={closing}
      />
      <ReopenMonthDialog
        open={showReopen} month={month}
        onOpenChange={setShowReopen} onConfirm={handleReopenMonth} reopening={reopening}
      />
      {showUpi && (
        <UpiSetupModal
          currentUpiId={config.maintenance_upi_id || ""}
          currentPayeeName={config.maintenance_payee_name || ""}
          saving={savingCfg}
          onSave={saveUpi}
          onClose={() => setShowUpi(false)}
        />
      )}

      <Toast msg={toast} />
    </div>
  );
}
