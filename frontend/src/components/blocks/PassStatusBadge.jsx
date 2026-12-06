import * as React from "react";
import { cn } from "cn";

// Visitor pass lifecycle: ACTIVE → USED | EXPIRED | REVOKED. Shared by the
// resident's passes page, the guard's gate check and the public pass page.
export const PASS_STATUS = {
  ACTIVE:  { label: "Active",  pill: "bg-emerald-50 text-emerald-700 ring-emerald-600/20", dot: "bg-emerald-500" },
  USED:    { label: "Used",    pill: "bg-sky-50 text-sky-700 ring-sky-600/20",             dot: "bg-sky-500" },
  EXPIRED: { label: "Expired", pill: "bg-slate-100 text-slate-600 ring-slate-500/20",      dot: "bg-slate-400" },
  REVOKED: { label: "Revoked", pill: "bg-rose-50 text-rose-700 ring-rose-600/20",          dot: "bg-rose-500" },
};

export function PassStatusBadge({ status, className }) {
  const s = PASS_STATUS[status] || PASS_STATUS.EXPIRED;
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset",
        s.pill,
        className,
      )}
    >
      <span className={cn("size-1.5 rounded-full", s.dot)} aria-hidden="true" />
      {s.label || status}
    </span>
  );
}

/** Whether a pass admits its visitor right now (the guard API's `usable`, computed client-side). */
export function isPassValidNow(pass, now = new Date()) {
  if (!pass || pass.status !== "ACTIVE") return false;
  return now >= new Date(pass.valid_from) && now <= new Date(pass.valid_until);
}

/** "Tower A · 1204", or just the unit number when the society has no towers. */
export function passUnitLabel(pass) {
  if (!pass) return "";
  return pass.tower_name ? `${pass.tower_name} · ${pass.unit_number}` : pass.unit_number;
}
