import * as React from "react";
import { cn } from "cn";

// Ticket lifecycle: OPEN → ASSIGNED → IN_PROGRESS → RESOLVED → CLOSED.
// Hues match the legacy STATUS_COLORS in components/tickets/TicketShared.jsx.
export const TICKET_STATUS = {
  OPEN:        { label: "Open",        pill: "bg-rose-50 text-rose-700 ring-rose-600/15",          dot: "bg-rose-500" },
  ASSIGNED:    { label: "Assigned",    pill: "bg-amber-50 text-amber-800 ring-amber-600/20",       dot: "bg-amber-500" },
  IN_PROGRESS: { label: "In progress", pill: "bg-sky-50 text-sky-800 ring-sky-600/20",             dot: "bg-sky-500" },
  RESOLVED:    { label: "Resolved",    pill: "bg-emerald-50 text-emerald-800 ring-emerald-600/20", dot: "bg-emerald-500" },
  CLOSED:      { label: "Closed",      pill: "bg-slate-100 text-slate-600 ring-slate-500/15",      dot: "bg-slate-400" },
};

export function TicketStatusBadge({ status, className }) {
  const known = TICKET_STATUS[status];
  const s = known || TICKET_STATUS.CLOSED;
  const label = known ? known.label : String(status || "Unknown").replace(/_/g, " ");

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset",
        s.pill,
        className,
      )}
    >
      <span className={cn("size-1.5 rounded-full", s.dot)} aria-hidden="true" />
      {label}
    </span>
  );
}
