/**
 * ExpenseSheetTab.jsx
 * ────────────────────
 * The month's society expenses (fixed + variable). Each unit's share is the
 * total divided by the residents with maintenance on; Generate Dues uses the
 * saved sheet. "Preview bill" shows one resident's invoice and can print it.
 */

import * as React from "react";
import { Eye, Info, LoaderCircle, Plus, Printer, Save, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Combobox } from "@/components/blocks/Combobox";
import { Field } from "@/components/blocks/Field";
import { api } from "@/services/api";
import { DEFAULT_FIXED_EXPENSE_ITEMS, DEFAULT_VARIABLE_EXPENSE_ITEMS } from "@/constants";
import { formatMonth } from "@/utils/formatDate";
import { buildSheetPayload, fmtINR2, perUnit, toFormItems, useItemList } from "./MaintenanceShared";

// ── Bill preview ────────────────────────────────────────────────────────────

function InvoiceItems({ title, items }) {
  if (!items?.length) return null;
  return (
    <section>
      <h4 className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">{title}</h4>
      <table className="w-full text-sm">
        <tbody className="divide-y">
          {items.map((item, i) => (
            <tr key={i}>
              <td className="w-8 py-1.5 text-muted-foreground tabular-nums">{i + 1}</td>
              <td className="py-1.5 text-foreground/90">{item.particulars}</td>
              <td className="py-1.5 text-right tabular-nums">₹ {fmtINR2(item.per_unit)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function TotalRow({ label, value, strong, muted }) {
  return (
    <div className={strong ? "flex justify-between border-t pt-2 text-base font-semibold" : "flex justify-between text-sm"}>
      <span className={muted ? "text-muted-foreground" : undefined}>{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  );
}

function BillPreviewDialog({ month, residents, open, onOpenChange }) {
  const [residentId,   setResidentId]   = React.useState(null);
  const [previewData,  setPreviewData]  = React.useState(null);
  const [previewLoad,  setPreviewLoad]  = React.useState(false);
  const [previewError, setPreviewError] = React.useState("");

  // Start fresh each time: the sheet may have changed since the last preview.
  React.useEffect(() => {
    if (open) { setResidentId(null); setPreviewData(null); setPreviewError(""); }
  }, [open]);

  const loadPreview = async (rid) => {
    setResidentId(rid);
    if (!rid) return;
    setPreviewLoad(true);
    setPreviewError("");
    setPreviewData(null);
    try {
      setPreviewData(await api.secretary.maintenance.getBillPreview(month, rid));
    } catch {
      setPreviewError("Failed to load bill preview.");
    } finally {
      setPreviewLoad(false);
    }
  };

  const groups = React.useMemo(() => [{
    label: undefined,
    options: residents.map((r) => ({
      value: r.id,
      label: `${r.name} · ${r.tower_name ? `${r.tower_name} · ` : ""}${r.unit_number}`,
    })),
  }], [residents]);

  const ml = formatMonth(month);
  const d = previewData;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] grid-rows-[auto_minmax(0,1fr)_auto] gap-0 p-0 sm:max-w-xl">
        <DialogHeader className="border-b p-6 pr-12">
          <DialogTitle>Invoice preview</DialogTitle>
          <DialogDescription>{ml}. Uses the expense sheet as just saved.</DialogDescription>
        </DialogHeader>

        <div className="grid content-start gap-5 overflow-y-auto p-6">
          <Field label="Resident" htmlFor="bill-resident">
            <Combobox
              id="bill-resident"
              value={residentId}
              onValueChange={loadPreview}
              groups={groups}
              placeholder="Choose a resident to preview their bill"
              searchPlaceholder="Search by name or unit"
              emptyText="No resident matches."
            />
          </Field>

          {previewLoad && (
            <div className="space-y-3">
              <Skeleton className="h-6 w-2/3" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-1/2" />
            </div>
          )}
          {previewError && <p className="text-sm text-destructive">{previewError}</p>}

          {d && !previewLoad && (
            // The id is what the print stylesheet in Maintenance.css keeps visible.
            <div id="maint-invoice-print" className="grid gap-5 rounded-xl border bg-card p-5">
              <div className="border-b pb-4 text-center">
                {d.society?.name && <p className="text-base font-semibold text-foreground">{d.society.name}</p>}
                {d.society?.address && <p className="text-xs text-muted-foreground">{d.society.address}</p>}
                <p className="mt-2 text-sm font-semibold text-brand-navy">Unit maintenance invoice · {d.resident.unit_number}</p>
                <p className="text-xs text-muted-foreground">{ml} · {d.resident.name}</p>
              </div>

              <InvoiceItems title="Fixed maintenance fees" items={d.fixed_items} />
              <InvoiceItems title="Variable maintenance fees" items={d.variable_items} />

              <div className="grid gap-1.5 rounded-lg bg-muted/50 p-4">
                {d.base_amount > 0 && <TotalRow label="Basic maintenance" value={`₹ ${fmtINR2(d.base_amount)}`} />}
                {d.expense_share > 0 && <TotalRow label={`Expense share (${d.unit_count} units)`} value={`₹ ${fmtINR2(d.expense_share)}`} />}
                <TotalRow label="Subtotal" value={`₹ ${fmtINR2(d.base_amount + d.expense_share)}`} />
                <TotalRow label="Less: advance paid" value="₹ —" muted />
                <TotalRow label="Add: previously due" value={`₹ ${fmtINR2(d.previously_due)}`} />
                <TotalRow label={`Add: interest on due @${d.interest_rate}%`} value={`₹ ${fmtINR2(d.interest_amount)}`} />
                <TotalRow label="Total" value={`₹ ${fmtINR2(d.total)}`} strong />
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="border-t px-6 py-4">
          <Button variant="outline" onClick={() => onOpenChange(false)}>Close</Button>
          {d && (
            <Button onClick={() => window.print()}>
              <Printer aria-hidden="true" />
              Print
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Item table ──────────────────────────────────────────────────────────────

function ItemTable({ title, idPrefix, items, defaultCount, unitCount, onChange, onRemove, onAdd }) {
  const total = items.reduce((s, i) => s + (Number(i.total_amount) || 0), 0);
  return (
    <Card className="gap-0 overflow-hidden py-0">
      <div className="flex items-baseline justify-between border-b px-5 py-3">
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        <span className="text-xs text-muted-foreground tabular-nums">Total ₹ {fmtINR2(total)}</span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[34rem] text-sm">
          <thead>
            <tr className="bg-muted/50 text-left text-xs text-muted-foreground">
              <th className="w-10 py-2 pl-5 font-medium">#</th>
              <th className="py-2 font-medium">Particulars</th>
              <th className="w-44 py-2 font-medium">Society total (₹)</th>
              <th className="w-32 py-2 text-right font-medium">Per unit (₹)</th>
              <th className="w-12 py-2 pr-3"><span className="sr-only">Remove</span></th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {items.map((item, idx) => (
              <tr key={idx}>
                <td className="py-2 pl-5 text-muted-foreground tabular-nums">{idx + 1}</td>
                <td className="py-2 pr-2">
                  <Input
                    className="h-8"
                    value={item.particulars}
                    onChange={(e) => onChange(idx, "particulars", e.target.value)}
                    placeholder="Item name"
                    aria-label={`${title}: item ${idx + 1} name`}
                  />
                </td>
                <td className="py-2 pr-2">
                  <Input
                    id={`${idPrefix}-${idx}`}
                    className="h-8 text-right tabular-nums"
                    type="number"
                    min="0"
                    step="0.01"
                    inputMode="decimal"
                    value={item.total_amount}
                    onChange={(e) => onChange(idx, "total_amount", e.target.value)}
                    placeholder="0.00"
                    aria-label={`${title}: item ${idx + 1} society total`}
                  />
                </td>
                <td className="py-2 text-right text-foreground/80 tabular-nums">
                  {unitCount > 0 ? fmtINR2(perUnit(item.total_amount, unitCount)) : <span className="text-muted-foreground/50">—</span>}
                </td>
                <td className="py-2 pr-3 text-right">
                  {idx >= defaultCount && (
                    <Button variant="ghost" size="icon-sm" className="text-muted-foreground" onClick={() => onRemove(idx)} aria-label={`Remove item ${idx + 1}`}>
                      <X />
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="border-t px-3 py-2">
        <Button variant="ghost" size="sm" className="text-brand-navy" onClick={onAdd}>
          <Plus aria-hidden="true" /> Add item
        </Button>
      </div>
    </Card>
  );
}

// ── Expense sheet tab ───────────────────────────────────────────────────────

export function ExpenseSheetTab({ month, showToast }) {
  const [loading,      setLoading]      = React.useState(true);
  const [saving,       setSaving]       = React.useState(false);
  const [unitCount,    setUnitCount]    = React.useState(0);
  const [interestRate, setInterestRate] = React.useState("21");
  const [showPreview,  setShowPreview]  = React.useState(false);
  const [residents,    setResidents]    = React.useState([]);

  const [fixedItems,    setFixedItems,    setFixed,    removeFixed,    addFixed]    = useItemList(DEFAULT_FIXED_EXPENSE_ITEMS);
  const [variableItems, setVariableItems, setVariable, removeVariable, addVariable] = useItemList(DEFAULT_VARIABLE_EXPENSE_ITEMS);

  React.useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      try {
        const [sheetData, resData] = await Promise.all([
          api.secretary.maintenance.getExpenseSheet(month),
          api.secretary.residents.list(),
        ]);
        if (cancelled) return;

        setUnitCount(sheetData.count || 0);
        setResidents((resData.residents || []).filter((r) => r.maintenance_enabled));

        const s = sheetData.sheet;
        if (s) {
          setFixedItems(toFormItems(s.fixed_items, DEFAULT_FIXED_EXPENSE_ITEMS));
          setVariableItems(toFormItems(s.variable_items, DEFAULT_VARIABLE_EXPENSE_ITEMS));
          setInterestRate(String(s.interest_rate ?? 21));
        }
      } catch {
        // silent — server may be down, form still usable
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [month]);

  const payload = () => buildSheetPayload(month, fixedItems, variableItems, interestRate);

  const save = async () => {
    setSaving(true);
    try {
      await api.secretary.maintenance.saveExpenseSheet(payload());
      showToast("Expense sheet saved — Generate Dues will use this breakdown.");
    } catch {
      showToast("Failed to save expense sheet.");
    } finally {
      setSaving(false);
    }
  };

  const openPreview = async () => {
    try { await api.secretary.maintenance.saveExpenseSheet(payload()); }
    catch { /* open preview anyway */ }
    setShowPreview(true);
  };

  const totalFixed    = fixedItems.reduce((s, i) => s + (Number(i.total_amount) || 0), 0);
  const totalVariable = variableItems.reduce((s, i) => s + (Number(i.total_amount) || 0), 0);
  const perUnitExp    = unitCount > 0 ? (totalFixed + totalVariable) / unitCount : 0;

  if (loading) {
    return (
      <div className="grid gap-4">
        <Skeleton className="h-12 w-full rounded-lg" />
        <Skeleton className="h-64 w-full rounded-xl" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  return (
    <div className="grid gap-4">
      <div className="flex gap-2 rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-900">
        <Info className="mt-0.5 size-4 shrink-0 text-sky-600" aria-hidden="true" />
        <p>
          <strong className="font-semibold tabular-nums">{unitCount}</strong> resident{unitCount !== 1 ? "s" : ""} with maintenance on.
          Enter the society's total expenses and each unit's share is worked out for you.
          {unitCount === 0 && " Turn on maintenance for residents first."}
        </p>
      </div>

      <ItemTable title="Fixed maintenance fees" idPrefix="fixed" items={fixedItems} defaultCount={DEFAULT_FIXED_EXPENSE_ITEMS.length}
        unitCount={unitCount} onChange={setFixed} onRemove={removeFixed} onAdd={addFixed} />

      <ItemTable title="Variable maintenance fees" idPrefix="variable" items={variableItems} defaultCount={DEFAULT_VARIABLE_EXPENSE_ITEMS.length}
        unitCount={unitCount} onChange={setVariable} onRemove={removeVariable} onAdd={addVariable} />

      <Card className="gap-4 p-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="grid gap-2">
          <Label htmlFor="interest-rate">Interest on arrears</Label>
          <div className="flex items-center gap-2">
            <Input
              id="interest-rate"
              className="w-24 text-right tabular-nums"
              type="number"
              min="0"
              max="100"
              step="0.1"
              value={interestRate}
              onChange={(e) => setInterestRate(e.target.value)}
            />
            <span className="text-sm text-muted-foreground">% per year</span>
          </div>
        </div>

        <div className="grid min-w-64 gap-1.5 rounded-lg bg-muted/50 p-4 text-sm">
          <div className="flex justify-between gap-6"><span className="text-muted-foreground">Fixed fees per unit</span><span className="tabular-nums">₹ {fmtINR2(unitCount > 0 ? totalFixed / unitCount : 0)}</span></div>
          <div className="flex justify-between gap-6"><span className="text-muted-foreground">Variable fees per unit</span><span className="tabular-nums">₹ {fmtINR2(unitCount > 0 ? totalVariable / unitCount : 0)}</span></div>
          <div className="flex justify-between gap-6 border-t pt-1.5 font-semibold"><span>Expense per unit</span><span className="tabular-nums">₹ {fmtINR2(perUnitExp)}</span></div>
          <p className="mt-1 text-xs text-muted-foreground">Each bill = the resident's base maintenance + ₹{fmtINR2(perUnitExp)}.</p>
        </div>
      </Card>

      <div className="flex flex-wrap justify-end gap-2">
        <Button
          variant="outline"
          onClick={openPreview}
          disabled={unitCount === 0}
          title={unitCount === 0 ? "Turn on maintenance for residents first" : "Preview the invoice for a specific resident"}
        >
          <Eye aria-hidden="true" /> Preview bill
        </Button>
        <Button onClick={save} disabled={saving}>
          {saving ? <LoaderCircle className="animate-spin" /> : <Save aria-hidden="true" />}
          {saving ? "Saving…" : "Save expense sheet"}
        </Button>
      </div>

      <BillPreviewDialog month={month} residents={residents} open={showPreview} onOpenChange={setShowPreview} />
    </div>
  );
}
