/**
 * vendorStatus.jsx: a vendor's verification status as the admin sees it.
 * VERIFICATION_PENDING → APPROVED | REJECTED | SUSPENDED. A vendor saved
 * before verification existed has no status; it reads as Approved while
 * active and Inactive otherwise (the same fallback the old list used).
 * Tones match the vendor chips in guide/guideContent.js.
 */

import * as React from "react";
import { cn } from "cn";

export const VENDOR_STATUS = {
  VERIFICATION_PENDING: { label: "Awaiting verification", pill: "bg-amber-50 text-amber-800 ring-amber-600/20",       dot: "bg-amber-500" },
  APPROVED:             { label: "Approved",              pill: "bg-emerald-50 text-emerald-800 ring-emerald-600/20", dot: "bg-emerald-500" },
  REJECTED:             { label: "Rejected",              pill: "bg-rose-50 text-rose-700 ring-rose-600/15",          dot: "bg-rose-500" },
  SUSPENDED:            { label: "Suspended",             pill: "bg-slate-100 text-slate-700 ring-slate-500/20",      dot: "bg-slate-500" },
  INACTIVE:             { label: "Inactive",              pill: "bg-zinc-50 text-zinc-500 ring-zinc-400/20",          dot: "bg-zinc-300" },
};

export function vendorStatusOf(v) {
  return v?.verification_status || (v?.active !== false ? "APPROVED" : "INACTIVE");
}

export function VendorStatusBadge({ status, className }) {
  const s = VENDOR_STATUS[status] || VENDOR_STATUS.INACTIVE;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset",
        s.pill,
        className,
      )}
    >
      <span className={cn("size-1.5 rounded-full", s.dot)} aria-hidden="true" />
      {s.label}
    </span>
  );
}

/** Small grey tag for a vendor switched off, shown beside the status. */
export function InactiveTag({ className }) {
  return (
    <span className={cn("rounded-md bg-muted px-1.5 py-px text-[10px] font-semibold tracking-wide text-muted-foreground uppercase", className)}>
      Inactive
    </span>
  );
}

export function TradeChips({ trades = [], max = Infinity, className }) {
  if (trades.length === 0) return <span className="text-sm text-muted-foreground">No trades set</span>;
  const shown = trades.slice(0, max);
  const rest = trades.length - shown.length;
  return (
    <span className={cn("flex flex-wrap gap-1", className)}>
      {shown.map((t) => (
        <span key={t} className="rounded-md bg-secondary px-1.5 py-0.5 text-xs font-medium whitespace-nowrap text-secondary-foreground">
          {t}
        </span>
      ))}
      {rest > 0 && (
        <span className="rounded-md px-1 py-0.5 text-xs font-medium text-muted-foreground" title={trades.slice(max).join(", ")}>
          +{rest}
        </span>
      )}
    </span>
  );
}
