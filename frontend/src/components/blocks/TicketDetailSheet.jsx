/**
 * TicketDetailSheet — read-only slide-over for one ticket.
 *
 * Built from the list row alone (GET /api/secretary/tickets returns t.* plus
 * raised_by_name and vendor_name), so opening it costs no extra request.
 * The admin rows (GET /api/tickets) also carry society_name,
 * raised_by_apartment and raised_by_number; those rows show only when present.
 *
 * The admin portal passes its own `describe` (lifecycle wording) and a
 * `footer` holding the assign / status form (pages/admin/AdminTicketSheet.jsx)
 * in place of the read-only note.
 *
 * Who moves a ticket, as documented in guide/guideContent.js:
 *   Nexso Admin assigns a vendor and closes the ticket at the end;
 *   the vendor moves it ASSIGNED → IN_PROGRESS → RESOLVED.
 * The "waiting on" copy below must stay in step with that.
 */

import * as React from "react";
import { Check, TriangleAlert } from "lucide-react";
import { cn } from "cn";

import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Separator } from "@/components/ui/separator";
import { TICKET_STATUS, TicketStatusBadge } from "@/components/blocks/TicketStatusBadge";
import { HighPriorityTag, isHighPriority, ticketAge } from "@/components/blocks/TicketTitle";
import { formatDateTime } from "@/utils/formatDate";

const LIFECYCLE = ["OPEN", "ASSIGNED", "IN_PROGRESS", "RESOLVED", "CLOSED"];

function waitingOn(t) {
  const vendor = t.vendor_name || "The vendor";
  switch (t.status) {
    case "OPEN":        return "Waiting for Nexso to assign a vendor.";
    case "ASSIGNED":    return `${vendor} has the job but hasn't started yet.`;
    case "IN_PROGRESS": return `${vendor} is working on it.`;
    case "RESOLVED":    return `${vendor} says it's done. Nexso will sign it off.`;
    case "CLOSED":      return "Signed off. Nothing left to do.";
    default:            return null;
  }
}

/**
 * The five-step OPEN → CLOSED stepper. `describe(t)` supplies the line under the
 * current step; it defaults to the secretary's wording above. The resident
 * portal passes its own (ResidentComplaints.jsx).
 */
export function TicketLifecycle({ t, describe = waitingOn }) {
  const current = LIFECYCLE.indexOf(t.status);

  return (
    <ol className="relative">
      {LIFECYCLE.map((key, i) => {
        const done = current > i || t.status === "CLOSED";
        const isCurrent = current === i && t.status !== "CLOSED";
        const last = i === LIFECYCLE.length - 1;
        return (
          <li key={key} className="relative flex gap-3 pb-5 last:pb-0">
            {!last && (
              <span
                aria-hidden="true"
                className={cn("absolute top-6 left-[11px] h-[calc(100%-1.25rem)] w-px", done ? "bg-brand-navy" : "bg-border")}
              />
            )}
            <span
              className={cn(
                "relative z-10 flex size-6 shrink-0 items-center justify-center rounded-full border text-[11px] font-semibold",
                done && "border-brand-navy bg-brand-navy text-white",
                isCurrent && "border-brand-sky bg-white text-brand-navy ring-4 ring-brand-sky/20",
                !done && !isCurrent && "border-border bg-white text-muted-foreground",
              )}
            >
              {done ? <Check className="size-3.5" aria-hidden="true" /> : i + 1}
            </span>
            <div className="min-w-0 pt-0.5">
              <p className={cn("text-sm", done || isCurrent ? "font-medium text-foreground" : "text-muted-foreground")}>
                {TICKET_STATUS[key].label}
                {isCurrent && <span className="sr-only"> (current step)</span>}
              </p>
              {(isCurrent || (last && t.status === "CLOSED")) && (
                <p className="mt-0.5 text-sm text-muted-foreground">{describe(t)}</p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function Detail({ label, children }) {
  return (
    <div className="grid grid-cols-[7.5rem_1fr] gap-3 py-2.5 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-foreground">{children}</dd>
    </div>
  );
}

export function TicketDetailSheet({ ticket: t, open, onOpenChange, describe, footer }) {
  const whereFrom = t ? [t.raised_by_apartment, t.raised_by_number].filter(Boolean).join(" · ") : "";

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full gap-0 sm:max-w-md">
        {t && (
          <>
            <SheetHeader className="gap-2 border-b p-6 pr-12">
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs text-muted-foreground">{t.ticket_id || `#${t.id}`}</span>
                <TicketStatusBadge status={t.status} />
                {isHighPriority(t) && <HighPriorityTag />}
              </div>
              <SheetTitle className="text-xl font-semibold tracking-tight">{t.category}</SheetTitle>
              <SheetDescription>
                Raised by {t.raised_by_name || "a resident"}
                {t.society_name ? ` · ${t.society_name}` : ""} · {ticketAge(t.created_at).toLowerCase()}
              </SheetDescription>
            </SheetHeader>

            <div className="flex-1 space-y-6 overflow-y-auto p-6">
              <section>
                <h3 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">Complaint</h3>
                <p className="mt-2 text-sm leading-relaxed whitespace-pre-wrap text-foreground">
                  {t.description || <span className="text-muted-foreground italic">No description was given.</span>}
                </p>
              </section>

              {t.escalated_at && (
                <div className="flex gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                  <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden="true" />
                  <p>
                    Raised to <strong className="font-semibold">High</strong> priority automatically on{" "}
                    {formatDateTime(t.escalated_at)}, after sitting unassigned for over 24 hours.
                  </p>
                </div>
              )}

              <section>
                <h3 className="mb-3 text-xs font-semibold tracking-wider text-muted-foreground uppercase">Progress</h3>
                <TicketLifecycle t={t} describe={describe} />
              </section>

              <Separator />

              <dl className="-my-2.5 divide-y">
                <Detail label="Vendor">
                  {t.vendor_name || <span className="text-muted-foreground italic">Not assigned yet</span>}
                </Detail>
                <Detail label="Raised by">
                  {t.raised_by_name || "—"}
                  {whereFrom && <span className="block text-xs text-muted-foreground tabular-nums">{whereFrom}</span>}
                </Detail>
                {t.society_name && <Detail label="Society">{t.society_name}</Detail>}
                <Detail label="Raised on">{formatDateTime(t.created_at)}</Detail>
                <Detail label="Last update">{formatDateTime(t.updated_at)}</Detail>
              </dl>
            </div>

            {footer ?? (
              <p className="border-t bg-muted/50 px-6 py-4 text-xs text-muted-foreground">
                Nexso staff assign vendors and sign tickets off. You can follow every step, but you can't change a ticket from here.
              </p>
            )}
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
