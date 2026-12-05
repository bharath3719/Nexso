/**
 * AccountTallyTab.jsx: billed vs collected vs spent, month by month, for a year.
 */

import * as React from "react";
import { FileDown, LoaderCircle, TableProperties } from "lucide-react";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/blocks/EmptyState";
import { SimpleSelect } from "@/components/blocks/SimpleSelect";
import { api } from "@/services/api";
import { formatMonth } from "@/utils/formatDate";

const inr = (n) => `₹${Math.abs(Number(n || 0)).toLocaleString("en-IN")}`;

function Surplus({ value }) {
  const n = Number(value);
  if (n > 0) return <span className="text-emerald-700">+{inr(n)}</span>;
  if (n < 0) return <span className="text-rose-700">−{inr(n)}</span>;
  return <span className="text-muted-foreground">₹0</span>;
}

function ClosurePill({ closed }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset",
        closed ? "bg-slate-100 text-slate-700 ring-slate-500/20" : "bg-amber-50 text-amber-700 ring-amber-600/20",
      )}
    >
      <span className={cn("size-1.5 rounded-full", closed ? "bg-slate-500" : "bg-amber-500")} aria-hidden="true" />
      {closed ? "Closed" : "Open"}
    </span>
  );
}

export function AccountTallyTab({ showToast }) {
  const thisYear = new Date().getFullYear();
  const [year,        setYear]        = React.useState(String(thisYear));
  const [tally,       setTally]       = React.useState([]);
  const [loading,     setLoading]     = React.useState(true);
  const [downloading, setDownloading] = React.useState(null);

  React.useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      try {
        const data = await api.secretary.maintenance.getTally(year);
        if (!cancelled) setTally(data.tally || []);
      } catch {
        if (!cancelled) showToast("Failed to load tally.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => { cancelled = true; };
  }, [year, showToast]);

  const downloadClosure = async (month) => {
    setDownloading(month);
    try {
      await api.secretary.maintenance.downloadClosurePdf(month);
    } catch {
      showToast("Failed to download closure PDF.");
    } finally {
      setDownloading(null);
    }
  };

  const totals = tally.reduce((acc, row) => {
    acc.billed    += Number(row.total_billed    || 0);
    acc.collected += Number(row.total_collected || 0);
    acc.expenses  += Number(row.total_expenses  || 0);
    acc.surplus   += Number(row.surplus_deficit || 0);
    return acc;
  }, { billed: 0, collected: 0, expenses: 0, surplus: 0 });

  const yearOptions = [0, 1, 2].map((o) => ({ value: String(thisYear - o), label: String(thisYear - o) }));
  const th = "py-2.5 text-xs font-medium text-muted-foreground";

  return (
    <div className="grid gap-4">
      <div>
        <SimpleSelect value={year} onValueChange={setYear} options={yearOptions} size="sm" aria-label="Year" className="w-32" />
      </div>

      <Card className="gap-0 overflow-hidden py-0">
        {loading ? (
          <div className="divide-y">
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="flex justify-between px-6 py-3.5"><Skeleton className="h-4 w-28" /><Skeleton className="h-4 w-64" /></div>
            ))}
          </div>
        ) : tally.length === 0 ? (
          <EmptyState icon={TableProperties} title={`No dues for ${year}`}>Generate dues first and the tally fills in month by month.</EmptyState>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[44rem] text-sm">
              <thead>
                <tr className="bg-muted/50 text-left">
                  <th className={cn(th, "pl-6")}>Month</th>
                  <th className={cn(th, "text-right")}>Billed</th>
                  <th className={cn(th, "text-right")}>Collected</th>
                  <th className={cn(th, "text-right")}>Expenses</th>
                  <th className={cn(th, "text-right")}>Surplus / deficit</th>
                  <th className={cn(th, "pl-6")}>Status</th>
                  <th className={cn(th, "pr-4")}><span className="sr-only">Closure PDF</span></th>
                </tr>
              </thead>
              <tbody className="divide-y tabular-nums">
                {tally.map((row) => (
                  <tr key={row.month} className="hover:bg-muted/30">
                    <td className="py-3 pl-6 font-medium text-foreground">{formatMonth(row.month)}</td>
                    <td className="py-3 text-right">{inr(row.total_billed)}</td>
                    <td className="py-3 text-right text-emerald-700">{inr(row.total_collected)}</td>
                    <td className="py-3 text-right text-violet-700">{inr(row.total_expenses)}</td>
                    <td className="py-3 text-right font-medium"><Surplus value={row.surplus_deficit} /></td>
                    <td className="py-3 pl-6"><ClosurePill closed={row.status === "CLOSED"} /></td>
                    <td className="py-3 pr-4 text-right">
                      {row.status === "CLOSED" && (
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          className="text-muted-foreground"
                          onClick={() => downloadClosure(row.month)}
                          disabled={downloading === row.month}
                          aria-label={`Download closure PDF for ${formatMonth(row.month)}`}
                          title="Download closure PDF"
                        >
                          {downloading === row.month ? <LoaderCircle className="animate-spin" /> : <FileDown />}
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="tabular-nums">
                <tr className="border-t bg-muted/50 font-semibold">
                  <td className="py-3 pl-6">Year total ({year})</td>
                  <td className="py-3 text-right">{inr(totals.billed)}</td>
                  <td className="py-3 text-right text-emerald-700">{inr(totals.collected)}</td>
                  <td className="py-3 text-right text-violet-700">{inr(totals.expenses)}</td>
                  <td className="py-3 text-right"><Surplus value={totals.surplus} /></td>
                  <td colSpan={2} />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
