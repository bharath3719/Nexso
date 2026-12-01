/**
 * SecretaryExpenses.jsx — Society Expense Ledger (SEC-104)
 *
 * Tabs: Overview (I&E Statement) | Expenses | Other Income | Annual Report
 *
 * Financial terminology used here follows Indian cooperative society accounting:
 *  - I&E Statement = Income & Expenditure (not P&L — societies are non-profit)
 *  - Surplus / Deficit (not Profit / Loss)
 *  - OpEx vs CapEx
 *  - Maintenance Fund / Sinking Fund / Corpus Fund
 */

import * as React from "react";
import {
  CalendarRange, ChartPie, Download, HandCoins, Info, LoaderCircle, MoreHorizontal, Pencil, Plus,
  ReceiptText, Trash2,
} from "lucide-react";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useConfirm } from "@/components/blocks/ConfirmDialog";
import { DatePicker, toDateString } from "@/components/blocks/DatePicker";
import { EmptyState } from "@/components/blocks/EmptyState";
import { Field, FormError } from "@/components/blocks/Field";
import { MonthPicker } from "@/components/blocks/MonthPicker";
import { PageHeader } from "@/components/blocks/PageHeader";
import { SimpleSelect } from "@/components/blocks/SimpleSelect";
import { ErrorBanner, getErrMsg } from "@/components/shared/ErrorBanner";
import { api } from "@/services/api";

// ── Constants ───────────────────────────────────────────────────────────────

export const EXPENSE_CATEGORIES = [
  {
    key: "SALARY_WAGES", label: "Salary & Wages",
    sub: ["Security Guard", "Sweeping / Housekeeping", "Gardener", "Lift Operator", "Society Manager", "Accountant / Clerk"],
  },
  {
    key: "UTILITIES", label: "Utilities",
    sub: ["Common Area Electricity", "Water (Municipal Supply)", "Generator Fuel", "Generator Maintenance", "Internet / CCTV Bandwidth"],
  },
  {
    key: "REPAIRS_MAINTENANCE", label: "Repairs & Maintenance",
    sub: ["Lift (Ad-hoc Repair)", "Plumbing", "Electrical (Common Area)", "Civil / Masonry", "Painting / Waterproofing", "Gate / Boom Barrier", "Pump Maintenance", "Terrace / Roof"],
  },
  {
    key: "AMC_CONTRACTS", label: "AMC / Contracts",
    sub: ["Lift AMC", "Fire Fighting System AMC", "CCTV / Intercom AMC", "Generator AMC", "Pest Control Contract", "Housekeeping Contract"],
  },
  {
    key: "ADMINISTRATIVE", label: "Administrative",
    sub: ["Printing & Stationery", "Bank Charges", "Postage / Courier", "Software / Subscription", "Office Expenses"],
  },
  {
    key: "INSURANCE", label: "Insurance",
    sub: ["Building Insurance", "Lift Insurance", "Common Facility Insurance", "Workmen Compensation"],
  },
  {
    key: "LEGAL_PROFESSIONAL", label: "Legal & Professional",
    sub: ["Audit Fees (CA)", "Legal Fees", "Society Registration", "Stamp Duty / NOC"],
  },
  {
    key: "EVENTS_FESTIVALS", label: "Events & Festivals",
    sub: ["Diwali Celebration", "Independence / Republic Day", "New Year", "Ganesh Chaturthi / Pooja", "Children's Day", "General Events"],
  },
  {
    key: "SINKING_FUND", label: "Sinking Fund Transfer",
    sub: ["Sinking Fund Contribution"],
  },
  {
    key: "CAPEX", label: "Capital Expenditure",
    sub: ["Lift Replacement", "CCTV Installation", "Generator Replacement", "Common Area Renovation", "Pump Replacement", "Gate Automation"],
  },
  {
    key: "OTHERS", label: "Others / Miscellaneous",
    sub: ["Miscellaneous"],
  },
];

const INCOME_CATEGORIES = [
  { key: "PARKING_CHARGES",   label: "Parking Charges" },
  { key: "HALL_BOOKING",      label: "Hall / Amenity Booking" },
  { key: "NOC_TRANSFER_FEES", label: "NOC / Transfer Fees" },
  { key: "PENALTY_INTEREST",  label: "Penalty / Late Fees from Residents" },
  { key: "FD_INTEREST",       label: "Bank FD / Savings Interest" },
  { key: "ADVERTISEMENT",     label: "Advertisement / Tower / Hoarding Rental" },
  { key: "DONATIONS",         label: "Donations / Contributions" },
  { key: "OTHERS",            label: "Others / Miscellaneous" },
];

const PAYMENT_MODES = [
  { key: "BANK_TRANSFER", label: "Bank Transfer / NEFT / RTGS", short: "Bank" },
  { key: "UPI",           label: "UPI",                         short: "UPI" },
  { key: "CHEQUE",        label: "Cheque",                      short: "Cheque" },
  { key: "CASH",          label: "Cash",                        short: "Cash" },
  { key: "OTHER",         label: "Other",                       short: "Other" },
];

const FUND_SOURCES = [
  { key: "MAINTENANCE_FUND", label: "Maintenance Fund (Day-to-day)", short: "Maintenance", pill: "bg-emerald-50 text-emerald-700 ring-emerald-600/20" },
  { key: "SINKING_FUND",     label: "Sinking Fund (Major repairs)",   short: "Sinking",     pill: "bg-amber-50 text-amber-700 ring-amber-600/20" },
  { key: "CORPUS_FUND",      label: "Corpus Fund (Reserve)",          short: "Corpus",      pill: "bg-violet-50 text-violet-700 ring-violet-600/20" },
  { key: "OTHER",            label: "Other",                          short: "Other",       pill: "bg-slate-100 text-slate-600 ring-slate-500/20" },
];

const EXPENSE_TYPES = [
  { key: "OPEX",  label: "OpEx (Recurring / Operating)" },
  { key: "CAPEX", label: "CapEx (One-time / Capital)" },
];

const toOptions = (list) => list.map((o) => ({ value: o.key, label: o.label }));

// ── Utility helpers ─────────────────────────────────────────────────────────

function fmt(amount) {
  const n = Number(amount) || 0;
  return "₹" + n.toLocaleString("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 0 });
}

function fmtDate(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function monthLabel(yyyyMm) {
  if (!yyyyMm) return "";
  const [y, m] = yyyyMm.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString("en-IN", { month: "short", year: "numeric" });
}

function currentMonth() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

const catLabel    = (key) => EXPENSE_CATEGORIES.find((c) => c.key === key)?.label || key;
const incCatLabel = (key) => INCOME_CATEGORIES.find((c) => c.key === key)?.label || key;
const modeShort   = (key) => PAYMENT_MODES.find((m) => m.key === key)?.short || key;

// ── Shared pieces ───────────────────────────────────────────────────────────

const TONE_TEXT = {
  emerald: "text-emerald-700", rose: "text-rose-700", navy: "text-brand-navy", sky: "text-sky-700",
};

function SummaryTile({ label, value, sub, tone = "navy", highlight }) {
  return (
    <div
      className={cn(
        "flex min-w-0 flex-col gap-1 rounded-xl border p-4 shadow-xs sm:p-5",
        highlight ? "border-brand-navy bg-brand-navy text-white" : "bg-card",
      )}
    >
      <span className={cn("text-xs font-medium", highlight ? "text-white/70" : "text-muted-foreground")}>{label}</span>
      <span className={cn("text-2xl font-semibold tracking-tight tabular-nums", highlight ? "text-brand-yellow" : TONE_TEXT[tone])}>
        {value}
      </span>
      {sub && <span className={cn("text-xs", highlight ? "text-white/60" : "text-muted-foreground")}>{sub}</span>}
    </div>
  );
}

function Bar({ label, amount, total, barClass = "bg-brand-sky" }) {
  const pct = total > 0 ? Math.round((amount / total) * 100) : 0;
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
        <span className="min-w-0 truncate text-foreground/80">{label}</span>
        <span className="shrink-0 font-medium text-foreground tabular-nums">
          {fmt(amount)} <span className="font-normal text-muted-foreground">· {pct}%</span>
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-muted" role="presentation">
        <div className={cn("h-full rounded-full transition-[width] duration-500", barClass)} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function TotalLine({ label, value, className }) {
  return (
    <div className={cn("mt-1 flex justify-between border-t pt-3 text-sm font-semibold", className)}>
      <span className="text-foreground/80">{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  );
}

function FundPill({ fund }) {
  const f = FUND_SOURCES.find((x) => x.key === fund) || FUND_SOURCES[3];
  return (
    <span className={cn("inline-flex rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset", f.pill)}>
      {f.short}
    </span>
  );
}

function TableSkeleton({ rows = 5 }) {
  return (
    <div className="divide-y">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-4 px-6 py-3.5">
          <Skeleton className="h-4 w-20" />
          <div className="flex-1 space-y-2"><Skeleton className="h-4 w-48" /><Skeleton className="h-3 w-32" /></div>
          <Skeleton className="h-4 w-16" />
        </div>
      ))}
    </div>
  );
}

/** Coloured total strip above a ledger. */
function LedgerTotal({ count, noun, month, total, tone }) {
  return (
    <div
      className={cn(
        "flex items-center justify-between rounded-lg border px-4 py-3",
        tone === "income" ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-amber-200 bg-amber-50 text-amber-900",
      )}
    >
      <span className="text-sm font-medium">{count} {noun} · {monthLabel(month)}</span>
      <span className="text-lg font-semibold tabular-nums">{fmt(total)}</span>
    </div>
  );
}

// ── Expense form dialog (add / edit) ────────────────────────────────────────

const emptyExpense = () => ({
  date: toDateString(new Date()),
  category: "", subcategory: "", description: "", amount: "",
  payment_mode: "BANK_TRANSFER", fund_source: "MAINTENANCE_FUND",
  expense_type: "OPEX", payee_name: "", reference_no: "", notes: "",
});

function ExpenseDialog({ open, initial, onOpenChange, onSave, saving, error }) {
  const [form, setForm] = React.useState(emptyExpense);
  const [localError, setLocalError] = React.useState("");

  React.useEffect(() => {
    if (open) { setForm(initial || emptyExpense()); setLocalError(""); }
  }, [open, initial]);

  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  const text = (k) => (e) => set(k)(e.target.value);

  const selectedCat = EXPENSE_CATEGORIES.find((c) => c.key === form.category);
  const subOptions  = selectedCat ? selectedCat.sub.map((s) => ({ value: s, label: s })) : [];

  function handleSubmit(e) {
    e.preventDefault();
    if (!form.date)                     { setLocalError("Pick the date of the expense."); return; }
    if (!(Number(form.amount) >= 1))    { setLocalError("Enter an amount of at least ₹1."); return; }
    if (!form.category)                 { setLocalError("Choose a category."); return; }
    if (!String(form.description).trim()) { setLocalError("Add a description."); return; }
    setLocalError("");
    onSave(form);
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !saving && onOpenChange(o)}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] grid-rows-[auto_minmax(0,1fr)_auto] gap-0 p-0 sm:max-w-2xl">
        <DialogHeader className="border-b p-6 pr-12">
          <DialogTitle>{initial ? "Edit expense" : "Add expense"}</DialogTitle>
          <DialogDescription>Recorded in the ledger and counted in this month's I&amp;E statement.</DialogDescription>
        </DialogHeader>

        <form id="expense-form" onSubmit={handleSubmit} className="grid content-start gap-4 overflow-y-auto p-6">
          <FormError message={localError || error} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Date" htmlFor="exp-date" required>
              <DatePicker id="exp-date" value={form.date} onChange={set("date")} disabled={saving} />
            </Field>
            <Field label="Amount" htmlFor="exp-amount" required>
              <div className="relative">
                <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground">₹</span>
                <Input id="exp-amount" type="number" min="1" step="0.01" inputMode="decimal" className="pl-7 tabular-nums"
                  value={form.amount} onChange={text("amount")} placeholder="0.00" disabled={saving} />
              </div>
            </Field>
            <Field label="Category" htmlFor="exp-cat" required>
              <SimpleSelect id="exp-cat" value={form.category}
                onValueChange={(v) => setForm((f) => ({ ...f, category: v, subcategory: "" }))}
                options={toOptions(EXPENSE_CATEGORIES)} disabled={saving} />
            </Field>
            <Field label="Sub-category" htmlFor="exp-sub">
              <SimpleSelect id="exp-sub" value={form.subcategory} onValueChange={set("subcategory")}
                options={subOptions} placeholder={selectedCat ? "Select…" : "Choose a category first"}
                disabled={saving || !selectedCat} />
            </Field>
          </div>

          <Field label="Description / purpose" htmlFor="exp-desc" required>
            <Input id="exp-desc" value={form.description} onChange={text("description")} placeholder="e.g. April salary for security guard" disabled={saving} />
          </Field>

          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Expense type" htmlFor="exp-type">
              <SimpleSelect id="exp-type" value={form.expense_type} onValueChange={set("expense_type")} options={toOptions(EXPENSE_TYPES)} disabled={saving} />
            </Field>
            <Field label="Fund / account" htmlFor="exp-fund">
              <SimpleSelect id="exp-fund" value={form.fund_source} onValueChange={set("fund_source")} options={toOptions(FUND_SOURCES)} disabled={saving} />
            </Field>
            <Field label="Payment mode" htmlFor="exp-mode">
              <SimpleSelect id="exp-mode" value={form.payment_mode} onValueChange={set("payment_mode")} options={toOptions(PAYMENT_MODES)} disabled={saving} />
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Payee name" htmlFor="exp-payee">
              <Input id="exp-payee" value={form.payee_name || ""} onChange={text("payee_name")} placeholder="Name of vendor / contractor" disabled={saving} />
            </Field>
            <Field label="Ref no. / cheque / UTR" htmlFor="exp-ref">
              <Input id="exp-ref" value={form.reference_no || ""} onChange={text("reference_no")} placeholder="Bill no., cheque no., UTR…" disabled={saving} />
            </Field>
          </div>

          <Field label="Notes" htmlFor="exp-notes" hint="Optional">
            <Textarea id="exp-notes" value={form.notes || ""} onChange={text("notes")} rows={2} className="min-h-16" disabled={saving} />
          </Field>
        </form>

        <DialogFooter className="border-t px-6 py-4">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>Cancel</Button>
          <Button type="submit" form="expense-form" disabled={saving}>
            {saving && <LoaderCircle className="animate-spin" />}
            {saving ? "Saving…" : "Save expense"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Income form dialog ──────────────────────────────────────────────────────

const emptyIncome = () => ({
  date: toDateString(new Date()),
  category: "", description: "", amount: "",
  payer_name: "", reference_no: "", payment_mode: "BANK_TRANSFER", notes: "",
});

function IncomeDialog({ open, onOpenChange, onSave, saving, error }) {
  const [form, setForm] = React.useState(emptyIncome);
  const [localError, setLocalError] = React.useState("");

  React.useEffect(() => {
    if (open) { setForm(emptyIncome()); setLocalError(""); }
  }, [open]);

  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  const text = (k) => (e) => set(k)(e.target.value);

  function handleSubmit(e) {
    e.preventDefault();
    if (!form.date)                       { setLocalError("Pick the date it was received."); return; }
    if (!(Number(form.amount) >= 1))      { setLocalError("Enter an amount of at least ₹1."); return; }
    if (!form.category)                   { setLocalError("Choose a category."); return; }
    if (!String(form.description).trim()) { setLocalError("Add a description."); return; }
    setLocalError("");
    onSave(form);
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !saving && onOpenChange(o)}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] grid-rows-[auto_minmax(0,1fr)_auto] gap-0 p-0 sm:max-w-2xl">
        <DialogHeader className="border-b p-6 pr-12">
          <DialogTitle>Add other income</DialogTitle>
          <DialogDescription>Anything beyond maintenance dues: parking, hall bookings, interest and so on.</DialogDescription>
        </DialogHeader>

        <form id="income-form" onSubmit={handleSubmit} className="grid content-start gap-4 overflow-y-auto p-6">
          <FormError message={localError || error} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Date" htmlFor="inc-date" required>
              <DatePicker id="inc-date" value={form.date} onChange={set("date")} disabled={saving} />
            </Field>
            <Field label="Amount" htmlFor="inc-amount" required>
              <div className="relative">
                <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground">₹</span>
                <Input id="inc-amount" type="number" min="1" step="0.01" inputMode="decimal" className="pl-7 tabular-nums"
                  value={form.amount} onChange={text("amount")} placeholder="0.00" disabled={saving} />
              </div>
            </Field>
          </div>
          <Field label="Income category" htmlFor="inc-cat" required>
            <SimpleSelect id="inc-cat" value={form.category} onValueChange={set("category")} options={toOptions(INCOME_CATEGORIES)} disabled={saving} />
          </Field>
          <Field label="Description" htmlFor="inc-desc" required>
            <Input id="inc-desc" value={form.description} onChange={text("description")} placeholder="e.g. Hall booking by Flat 204 for birthday party" disabled={saving} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Received from" htmlFor="inc-from">
              <Input id="inc-from" value={form.payer_name} onChange={text("payer_name")} placeholder="Name / flat no." disabled={saving} />
            </Field>
            <Field label="Reference no." htmlFor="inc-ref">
              <Input id="inc-ref" value={form.reference_no} onChange={text("reference_no")} placeholder="UTR / cheque no." disabled={saving} />
            </Field>
            <Field label="Payment mode" htmlFor="inc-mode">
              <SimpleSelect id="inc-mode" value={form.payment_mode} onValueChange={set("payment_mode")} options={toOptions(PAYMENT_MODES)} disabled={saving} />
            </Field>
          </div>
        </form>

        <DialogFooter className="border-t px-6 py-4">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>Cancel</Button>
          <Button type="submit" form="income-form" disabled={saving}>
            {saving && <LoaderCircle className="animate-spin" />}
            {saving ? "Saving…" : "Save income entry"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Tab: Overview (I&E statement) ───────────────────────────────────────────

function OverviewTab() {
  const [month,   setMonth]   = React.useState(currentMonth());
  const [summary, setSummary] = React.useState(null);
  const [loading, setLoading] = React.useState(true);
  const [error,   setError]   = React.useState("");

  const load = React.useCallback(() => {
    setLoading(true);
    setError("");
    api.secretary.expenses.summary(month)
      .then((d) => setSummary(d))
      .catch((err) => setError(getErrMsg(err)))
      .finally(() => setLoading(false));
  }, [month]);

  React.useEffect(() => { load(); }, [load]);

  const s = summary;
  const surplus = s ? s.surplus_deficit >= 0 : true;
  const byCategory = s?.expenses?.by_category || [];

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center gap-3">
        <MonthPicker value={month} onChange={setMonth} />
        <span className="text-xs text-muted-foreground">Income &amp; Expenditure, cooperative society format</span>
      </div>

      <ErrorBanner message={error} onRetry={load} />

      {loading && !s ? (
        <div className="grid gap-4">
          <div className="grid gap-3 @3xl/page:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-28 rounded-xl" />)}</div>
          <div className="grid gap-4 @4xl/page:grid-cols-2">{[0, 1].map((i) => <Skeleton key={i} className="h-64 rounded-xl" />)}</div>
        </div>
      ) : s && s.income && s.expenses ? (
        <div className={cn("grid gap-4 transition-opacity", loading && "opacity-60")}>
          <div className="grid gap-3 @3xl/page:grid-cols-3">
            <SummaryTile
              label="Total income"
              value={fmt(s.income.total)}
              sub={`Dues ${fmt(s.income.maintenance_collected)} + other ${fmt(s.income.other_income)}`}
              tone="emerald"
            />
            <SummaryTile
              label="Total expenditure"
              value={fmt(s.expenses.total)}
              sub={`${byCategory.length} categor${byCategory.length !== 1 ? "ies" : "y"}`}
              tone="rose"
            />
            <SummaryTile
              label={surplus ? "Net surplus" : "Net deficit"}
              value={fmt(Math.abs(s.surplus_deficit))}
              sub={monthLabel(s.month)}
              highlight
            />
          </div>

          <div className="grid items-start gap-4 @4xl/page:grid-cols-2">
            <Card className="gap-4">
              <CardHeader><CardTitle className="text-base">Expenditure by category</CardTitle></CardHeader>
              <CardContent className="grid gap-3">
                {byCategory.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No expenses recorded this month.</p>
                ) : (
                  <>
                    {byCategory.map((row) => (
                      <Bar key={row.category} label={catLabel(row.category)} amount={Number(row.total)} total={s.expenses.total} />
                    ))}
                    <TotalLine label="Total expenditure" value={fmt(s.expenses.total)} className="text-rose-700" />
                  </>
                )}
              </CardContent>
            </Card>

            <Card className="gap-4">
              <CardHeader><CardTitle className="text-base">Income breakdown</CardTitle></CardHeader>
              <CardContent className="grid gap-3">
                <Bar label="Maintenance dues collected" amount={Number(s.income.maintenance_collected)} total={s.income.total} barClass="bg-emerald-500" />
                {(s.other_income_by_category || []).map((row) => (
                  <Bar key={row.category} label={incCatLabel(row.category)} amount={Number(row.total)} total={s.income.total} barClass="bg-emerald-300" />
                ))}
                <TotalLine label="Total income" value={fmt(s.income.total)} className="text-emerald-700" />

                <div className={cn("mt-2 rounded-lg border p-4", surplus ? "border-emerald-200 bg-emerald-50" : "border-rose-200 bg-rose-50")}>
                  <div className={cn("flex items-baseline justify-between font-semibold", surplus ? "text-emerald-800" : "text-rose-800")}>
                    <span className="text-sm">{surplus ? "Net surplus" : "Net deficit"}</span>
                    <span className="text-lg tabular-nums">{fmt(Math.abs(s.surplus_deficit))}</span>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {surplus
                      ? "Society is in surplus this month. Consider transferring excess to the Sinking Fund."
                      : "Society is in deficit this month. Review high-spend categories."}
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      ) : null}
    </div>
  );
}

// ── Tab: Expense ledger ─────────────────────────────────────────────────────

function ExpensesTab() {
  const [month,      setMonth]      = React.useState(currentMonth());
  const [catFilter,  setCatFilter]  = React.useState("");
  const [typeFilter, setTypeFilter] = React.useState("");
  const [expenses,   setExpenses]   = React.useState([]);
  const [loading,    setLoading]    = React.useState(true);
  const [error,      setError]      = React.useState("");

  const [formOpen,  setFormOpen]  = React.useState(false);
  const [editing,   setEditing]   = React.useState(null);
  const [saving,    setSaving]    = React.useState(false);
  const [formError, setFormError] = React.useState("");
  const [confirm, confirmDialog] = useConfirm();

  const load = React.useCallback(() => {
    setLoading(true);
    setError("");
    const params = { month };
    if (catFilter)  params.category     = catFilter;
    if (typeFilter) params.expense_type = typeFilter;
    api.secretary.expenses.list(params)
      .then((d) => setExpenses(d.expenses || []))
      .catch((err) => setError(getErrMsg(err)))
      .finally(() => setLoading(false));
  }, [month, catFilter, typeFilter]);

  React.useEffect(() => { load(); }, [load]);

  const total = expenses.reduce((s, e) => s + Number(e.amount), 0);

  const openAdd  = () => { setEditing(null); setFormError(""); setFormOpen(true); };
  const openEdit = (exp) => { setEditing({ ...exp, date: exp.date?.slice(0, 10) }); setFormError(""); setFormOpen(true); };

  async function handleSave(form) {
    setSaving(true);
    setFormError("");
    try {
      if (editing) await api.secretary.expenses.update(editing.id, form);
      else         await api.secretary.expenses.create(form);
      setFormOpen(false);
      load();
    } catch (err) {
      setFormError(getErrMsg(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(exp) {
    const ok = await confirm({
      title: "Delete this expense?",
      description: `“${exp.description}” (${fmt(exp.amount)}) will be removed from the ledger.`,
      confirmText: "Delete",
      destructive: true,
    });
    if (!ok) return;
    try {
      await api.secretary.expenses.delete(exp.id);
      load();
    } catch (err) {
      setError(getErrMsg(err));
    }
  }

  const head = "text-xs font-medium text-muted-foreground";

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <MonthPicker value={month} onChange={setMonth} className="h-8" />
        <SimpleSelect value={catFilter} onValueChange={setCatFilter} size="sm" className="w-52" aria-label="Category"
          options={[{ value: "", label: "All categories" }, ...toOptions(EXPENSE_CATEGORIES)]} />
        <SimpleSelect value={typeFilter} onValueChange={setTypeFilter} size="sm" className="w-36" aria-label="Expense type"
          options={[{ value: "", label: "All types" }, { value: "OPEX", label: "OpEx only" }, { value: "CAPEX", label: "CapEx only" }]} />
        <Button size="sm" className="ml-auto" onClick={openAdd}><Plus aria-hidden="true" /> Add expense</Button>
      </div>

      <ErrorBanner message={error} onRetry={load} />

      {expenses.length > 0 && !loading && (
        <LedgerTotal count={expenses.length} noun={expenses.length === 1 ? "expense" : "expenses"} month={month} total={total} />
      )}

      <Card className="gap-0 overflow-hidden py-0">
        {loading && expenses.length === 0 ? (
          <TableSkeleton />
        ) : expenses.length === 0 ? (
          <EmptyState
            icon={ReceiptText}
            title={`No expenses for ${monthLabel(month)}`}
            action={<Button onClick={openAdd}><Plus aria-hidden="true" /> Add the first expense</Button>}
          >
            {catFilter || typeFilter ? "Nothing matches these filters." : "Record salaries, bills and repairs as they're paid."}
          </EmptyState>
        ) : (
          <div className={cn("overflow-x-auto transition-opacity", loading && "opacity-60")}>
            <Table className="min-w-[52rem]">
              <TableHeader>
                <TableRow className="bg-muted/50 hover:bg-muted/50">
                  <TableHead className={cn(head, "pl-6")}>Date</TableHead>
                  <TableHead className={head}>Category</TableHead>
                  <TableHead className={head}>Description</TableHead>
                  <TableHead className={head}>Payee</TableHead>
                  <TableHead className={head}>Mode</TableHead>
                  <TableHead className={head}>Fund</TableHead>
                  <TableHead className={cn(head, "text-right")}>Amount</TableHead>
                  <TableHead className="w-12 pr-4"><span className="sr-only">Actions</span></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {expenses.map((exp) => (
                  <TableRow key={exp.id} className="align-top">
                    <TableCell className="py-3 pl-6 text-foreground/80 tabular-nums">{fmtDate(exp.date)}</TableCell>
                    <TableCell className="py-3 whitespace-normal">
                      <p className="font-medium text-foreground">{catLabel(exp.category)}</p>
                      {exp.subcategory && <p className="text-xs text-muted-foreground">{exp.subcategory}</p>}
                      {exp.expense_type === "CAPEX" && (
                        <span className="mt-1 inline-flex rounded bg-amber-50 px-1.5 py-0.5 text-[11px] font-semibold text-amber-800">CapEx</span>
                      )}
                    </TableCell>
                    <TableCell className="max-w-64 py-3 whitespace-normal">
                      <p className="text-foreground/90">{exp.description}</p>
                      {exp.reference_no && <p className="text-xs text-muted-foreground">Ref: {exp.reference_no}</p>}
                      {exp.notes && <p className="text-xs text-muted-foreground italic">{exp.notes}</p>}
                    </TableCell>
                    <TableCell className="py-3 text-foreground/80">{exp.payee_name || "—"}</TableCell>
                    <TableCell className="py-3 text-muted-foreground">{modeShort(exp.payment_mode)}</TableCell>
                    <TableCell className="py-3"><FundPill fund={exp.fund_source} /></TableCell>
                    <TableCell className="py-3 text-right font-semibold text-foreground tabular-nums">{fmt(exp.amount)}</TableCell>
                    <TableCell className="py-2 pr-4 text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon-sm" className="text-muted-foreground" aria-label={`Actions for ${exp.description}`}>
                            <MoreHorizontal />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-36">
                          <DropdownMenuItem onSelect={() => openEdit(exp)}><Pencil /> Edit</DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem variant="destructive" onSelect={() => handleDelete(exp)}><Trash2 /> Delete</DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </Card>

      <ExpenseDialog open={formOpen} initial={editing} onOpenChange={setFormOpen} onSave={handleSave} saving={saving} error={formError} />
      {confirmDialog}
    </div>
  );
}

// ── Tab: Other income ───────────────────────────────────────────────────────

function OtherIncomeTab() {
  const [month,      setMonth]      = React.useState(currentMonth());
  const [incomeList, setIncomeList] = React.useState([]);
  const [loading,    setLoading]    = React.useState(true);
  const [error,      setError]      = React.useState("");
  const [formOpen,   setFormOpen]   = React.useState(false);
  const [saving,     setSaving]     = React.useState(false);
  const [formError,  setFormError]  = React.useState("");
  const [confirm, confirmDialog] = useConfirm();

  const load = React.useCallback(() => {
    setLoading(true);
    api.secretary.otherIncome.list({ month })
      .then((d) => { setIncomeList(d.income || []); setError(""); })
      .catch((err) => setError(getErrMsg(err)))
      .finally(() => setLoading(false));
  }, [month]);

  React.useEffect(() => { load(); }, [load]);

  const total = incomeList.reduce((s, i) => s + Number(i.amount), 0);

  async function handleSave(form) {
    setSaving(true);
    setFormError("");
    try {
      await api.secretary.otherIncome.create(form);
      setFormOpen(false);
      load();
    } catch (err) {
      setFormError(getErrMsg(err));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(item) {
    const ok = await confirm({
      title: "Delete this income entry?",
      description: `“${item.description}” (${fmt(item.amount)}) will be removed.`,
      confirmText: "Delete",
      destructive: true,
    });
    if (!ok) return;
    try {
      await api.secretary.otherIncome.delete(item.id);
      load();
    } catch (err) {
      setError(getErrMsg(err));
    }
  }

  const head = "text-xs font-medium text-muted-foreground";

  return (
    <div className="grid gap-4">
      <div className="flex gap-2 rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-900">
        <Info className="mt-0.5 size-4 shrink-0 text-sky-600" aria-hidden="true" />
        <p>
          Income beyond monthly maintenance dues: parking fees, hall bookings, NOC / transfer charges, penalty
          interest, FD interest, advertising. Maintenance dues collected are pulled in from the dues system and
          appear in the I&amp;E overview.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <MonthPicker value={month} onChange={setMonth} className="h-8" />
        <Button size="sm" className="ml-auto" onClick={() => { setFormError(""); setFormOpen(true); }}>
          <Plus aria-hidden="true" /> Add income entry
        </Button>
      </div>

      <ErrorBanner message={error} onRetry={load} />

      {incomeList.length > 0 && !loading && (
        <LedgerTotal count={incomeList.length} noun={incomeList.length === 1 ? "entry" : "entries"} month={month} total={total} tone="income" />
      )}

      <Card className="gap-0 overflow-hidden py-0">
        {loading && incomeList.length === 0 ? (
          <TableSkeleton rows={3} />
        ) : incomeList.length === 0 ? (
          <EmptyState icon={HandCoins} title={`No other income for ${monthLabel(month)}`} />
        ) : (
          <div className={cn("overflow-x-auto transition-opacity", loading && "opacity-60")}>
            <Table className="min-w-[48rem]">
              <TableHeader>
                <TableRow className="bg-muted/50 hover:bg-muted/50">
                  <TableHead className={cn(head, "pl-6")}>Date</TableHead>
                  <TableHead className={head}>Category</TableHead>
                  <TableHead className={head}>Description</TableHead>
                  <TableHead className={head}>From</TableHead>
                  <TableHead className={head}>Mode</TableHead>
                  <TableHead className={head}>Ref no.</TableHead>
                  <TableHead className={cn(head, "text-right")}>Amount</TableHead>
                  <TableHead className="w-12 pr-4"><span className="sr-only">Delete</span></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {incomeList.map((item) => (
                  <TableRow key={item.id} className="align-top">
                    <TableCell className="py-3 pl-6 text-foreground/80 tabular-nums">{fmtDate(item.date)}</TableCell>
                    <TableCell className="py-3 font-medium whitespace-normal text-foreground">{incCatLabel(item.category)}</TableCell>
                    <TableCell className="max-w-64 py-3 whitespace-normal text-foreground/90">{item.description}</TableCell>
                    <TableCell className="py-3 text-foreground/80">{item.payer_name || "—"}</TableCell>
                    <TableCell className="py-3 text-muted-foreground">{modeShort(item.payment_mode)}</TableCell>
                    <TableCell className="py-3 text-xs text-muted-foreground">{item.reference_no || "—"}</TableCell>
                    <TableCell className="py-3 text-right font-semibold text-emerald-700 tabular-nums">{fmt(item.amount)}</TableCell>
                    <TableCell className="py-2 pr-4 text-right">
                      <Button variant="ghost" size="icon-sm" className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                        onClick={() => handleDelete(item)} aria-label={`Delete ${item.description}`}>
                        <Trash2 />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </Card>

      <IncomeDialog open={formOpen} onOpenChange={setFormOpen} onSave={handleSave} saving={saving} error={formError} />
      {confirmDialog}
    </div>
  );
}

// ── Tab: Annual report ──────────────────────────────────────────────────────

function AnnualReportTab() {
  const curYear = new Date().getFullYear();
  const [year,    setYear]    = React.useState(String(curYear));
  const [data,    setData]    = React.useState(null);
  const [loading, setLoading] = React.useState(true);
  const [error,   setError]   = React.useState("");

  const load = React.useCallback(() => {
    setLoading(true);
    setError("");
    api.secretary.expenses.annual(year)
      .then((d) => setData(d))
      .catch((err) => setError(getErrMsg(err)))
      .finally(() => setLoading(false));
  }, [year]);

  React.useEffect(() => { load(); }, [load]);

  const yearOptions = Array.from({ length: 5 }, (_, i) => ({ value: String(curYear - i), label: String(curYear - i) }));
  const months = data?.months || [];

  function downloadCSV() {
    if (!data) return;
    const header = ["Month", "Maintenance Collected", "Other Income", "Total Income", "Total Expenses", "Net Surplus/Deficit"];
    const rows   = months.map((m) => [
      monthLabel(m.month),
      m.maintenance, m.other_income,
      m.maintenance + m.other_income,
      m.expenses,
      m.surplus,
    ]);
    const totalsRow = rows.reduce(
      (acc, r) => [acc[0], acc[1] + Number(r[1]), acc[2] + Number(r[2]), acc[3] + Number(r[3]), acc[4] + Number(r[4]), acc[5] + Number(r[5])],
      ["TOTAL", 0, 0, 0, 0, 0],
    );
    const csv = [header, ...rows, totalsRow].map((r) => r.map((v) => `"${v}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement("a");
    a.href     = url;
    a.download = `nexso-ie-statement-${year}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const totals = months.reduce(
    (acc, m) => ({
      maintenance:  acc.maintenance + m.maintenance,
      other_income: acc.other_income + m.other_income,
      expenses:     acc.expenses + m.expenses,
      surplus:      acc.surplus + m.surplus,
    }),
    { maintenance: 0, other_income: 0, expenses: 0, surplus: 0 },
  );
  const bracket = (n) => (n >= 0 ? fmt(n) : `(${fmt(Math.abs(n))})`);
  const head = "text-xs font-medium text-muted-foreground";

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <SimpleSelect value={year} onValueChange={setYear} options={yearOptions} size="sm" className="w-28" aria-label="Year" />
        <span className="text-xs text-muted-foreground">Annual I&amp;E statement</span>
        {data && (
          <Button size="sm" variant="outline" className="ml-auto" onClick={downloadCSV}>
            <Download aria-hidden="true" /> Download CSV
          </Button>
        )}
      </div>

      <ErrorBanner message={error} onRetry={load} />

      {loading && !data ? (
        <div className="grid gap-4">
          <div className="grid grid-cols-2 gap-3 @4xl/page:grid-cols-5">{[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-24 rounded-xl" />)}</div>
          <Skeleton className="h-96 rounded-xl" />
        </div>
      ) : data && (
        <div className={cn("grid gap-4 transition-opacity", loading && "opacity-60")}>
          <div className="grid grid-cols-2 gap-3 @4xl/page:grid-cols-5">
            <SummaryTile label="Total income"      value={fmt(totals.maintenance + totals.other_income)} tone="emerald" />
            <SummaryTile label="Maintenance dues"  value={fmt(totals.maintenance)} tone="navy" sub="Collected (paid dues)" />
            <SummaryTile label="Other income"      value={fmt(totals.other_income)} tone="sky" />
            <SummaryTile label="Total expenditure" value={fmt(totals.expenses)} tone="rose" />
            <SummaryTile label={totals.surplus >= 0 ? "Net surplus" : "Net deficit"} value={fmt(Math.abs(totals.surplus))} highlight />
          </div>

          <Card className="gap-0 overflow-hidden py-0">
            <div className="overflow-x-auto">
              <Table className="min-w-[44rem]">
                <TableHeader>
                  <TableRow className="bg-muted/50 hover:bg-muted/50">
                    <TableHead className={cn(head, "pl-6")}>Month</TableHead>
                    <TableHead className={cn(head, "text-right")}>Maint. dues</TableHead>
                    <TableHead className={cn(head, "text-right")}>Other income</TableHead>
                    <TableHead className={cn(head, "text-right")}>Total income</TableHead>
                    <TableHead className={cn(head, "text-right")}>Expenditure</TableHead>
                    <TableHead className={cn(head, "pr-6 text-right")}>Surplus / (deficit)</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="tabular-nums">
                  {months.map((m) => {
                    const income = m.maintenance + m.other_income;
                    const active = income > 0 || m.expenses > 0;
                    return (
                      <TableRow key={m.month} className={cn(!active && "text-muted-foreground/70")}>
                        <TableCell className="pl-6 font-medium text-foreground">{monthLabel(m.month)}</TableCell>
                        <TableCell className="text-right">{m.maintenance > 0 ? fmt(m.maintenance) : "—"}</TableCell>
                        <TableCell className="text-right text-sky-700">{m.other_income > 0 ? fmt(m.other_income) : "—"}</TableCell>
                        <TableCell className="text-right font-semibold text-emerald-700">{income > 0 ? fmt(income) : "—"}</TableCell>
                        <TableCell className="text-right text-rose-700">{m.expenses > 0 ? fmt(m.expenses) : "—"}</TableCell>
                        <TableCell className={cn("pr-6 text-right font-semibold", m.surplus >= 0 ? "text-emerald-700" : "text-rose-700")}>
                          {active ? bracket(m.surplus) : "—"}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
                <TableFooter className="tabular-nums">
                  <TableRow className="font-semibold">
                    <TableCell className="pl-6">Total {year}</TableCell>
                    <TableCell className="text-right">{fmt(totals.maintenance)}</TableCell>
                    <TableCell className="text-right text-sky-700">{fmt(totals.other_income)}</TableCell>
                    <TableCell className="text-right text-emerald-700">{fmt(totals.maintenance + totals.other_income)}</TableCell>
                    <TableCell className="text-right text-rose-700">{fmt(totals.expenses)}</TableCell>
                    <TableCell className={cn("pr-6 text-right", totals.surplus >= 0 ? "text-emerald-700" : "text-rose-700")}>{bracket(totals.surplus)}</TableCell>
                  </TableRow>
                </TableFooter>
              </Table>
            </div>
          </Card>

          <p className="text-xs text-muted-foreground">
            Figures in brackets are a deficit. This statement is for internal management. For the statutory audit,
            share it with your chartered accountant along with supporting vouchers and bank statements.
          </p>
        </div>
      )}
    </div>
  );
}

// ── Page ────────────────────────────────────────────────────────────────────

export function SecretaryExpenses() {
  const [tab, setTab] = React.useState("overview");

  return (
    <div className="nx-ui @container/page mx-auto flex w-full max-w-7xl flex-col gap-6">
      <PageHeader title="Finances" description="Expense ledger, other income and the Income & Expenditure statement." />

      <Tabs value={tab} onValueChange={setTab} className="gap-5">
        <div className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <TabsList>
            <TabsTrigger value="overview" className="px-3"><ChartPie aria-hidden="true" /> I&amp;E overview</TabsTrigger>
            <TabsTrigger value="expenses" className="px-3"><ReceiptText aria-hidden="true" /> Expense ledger</TabsTrigger>
            <TabsTrigger value="income" className="px-3"><HandCoins aria-hidden="true" /> Other income</TabsTrigger>
            <TabsTrigger value="annual" className="px-3"><CalendarRange aria-hidden="true" /> Annual report</TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="overview">{tab === "overview" && <OverviewTab />}</TabsContent>
        <TabsContent value="expenses">{tab === "expenses" && <ExpensesTab />}</TabsContent>
        <TabsContent value="income">{tab === "income" && <OtherIncomeTab />}</TabsContent>
        <TabsContent value="annual">{tab === "annual" && <AnnualReportTab />}</TabsContent>
      </Tabs>
    </div>
  );
}
