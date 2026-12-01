import * as React from "react";
import { cn } from "cn";

export const isHighPriority = (t) => ["HIGH", "URGENT"].includes(String(t?.priority).toUpperCase());

export function HighPriorityTag({ className }) {
  return (
    <span
      className={cn(
        "shrink-0 rounded-md bg-rose-50 px-1.5 py-px text-[10px] font-semibold tracking-wide text-rose-700 uppercase ring-1 ring-rose-600/15 ring-inset",
        className,
      )}
    >
      High
    </span>
  );
}

/** Two-line ticket label: category (+ High tag) over "ID · description". */
export function TicketTitle({ t, className }) {
  return (
    <div className={cn("min-w-0", className)}>
      <div className="flex items-center gap-2">
        <span className="truncate font-medium text-foreground">{t.category}</span>
        {isHighPriority(t) && <HighPriorityTag />}
      </div>
      <p className="mt-0.5 truncate text-xs text-muted-foreground">
        <span className="font-mono">{t.ticket_id || `#${t.id}`}</span>
        {t.description ? ` · ${t.description}` : ""}
      </p>
    </div>
  );
}

/**
 * Invisible button stretched over its row (the row needs `relative`), so the
 * whole row is clickable and still a real, keyboard-reachable button.
 */
export function TicketRowButton({ t, onOpen }) {
  return (
    <button
      type="button"
      onClick={() => onOpen(t)}
      aria-label={`Open ticket ${t.ticket_id || t.id}: ${t.category}`}
      className="absolute inset-0 z-10 cursor-pointer focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset"
    />
  );
}

/** "Today" / "Yesterday" / "3 days ago", falling back to a date after a month. */
export function ticketAge(value, now = new Date()) {
  if (!value) return "—";
  const d = new Date(value);
  const startOf = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((startOf(now) - startOf(d)) / 864e5);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 30) return `${days} days ago`;
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
}
