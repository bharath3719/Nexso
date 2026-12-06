/**
 * VendorTicketSheet.jsx
 * ──────────────────────
 * The vendor's side panel for one ticket, plus the one action a vendor has:
 * advance it a single step (PATCH /api/vendor-portal/tickets/:id/status).
 *
 *   ASSIGNED    → "Start work"    → IN_PROGRESS
 *   IN_PROGRESS → "Mark resolved" → RESOLVED
 *   RESOLVED / CLOSED: nothing. Nexso signs a ticket off, not the vendor.
 *
 * Each step sends the resident a WhatsApp, and none can be undone, so
 * "Mark resolved" asks first. The button labels and the "nothing to do" line
 * in the footer are quoted in guide/guideContent.js (VENDOR_GUIDE); keep the
 * two in step.
 *
 * Shared by VendorDashboard (recent tickets) and VendorTickets.
 */

import * as React from "react";
import { Check, LoaderCircle, MapPin, MessageCircle, Phone, Play, UserRound } from "lucide-react";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { FormError } from "@/components/blocks/Field";
import { useConfirm } from "@/components/blocks/ConfirmDialog";
import { TicketLifecycle } from "@/components/blocks/TicketDetailSheet";
import { TicketStatusBadge } from "@/components/blocks/TicketStatusBadge";
import { HighPriorityTag, isHighPriority, ticketAge } from "@/components/blocks/TicketTitle";
import { api } from "@/services/api";
import { formatDateTime } from "@/utils/formatDate";

// ── Shared helpers ──────────────────────────────────────────────────────────

/** The next step for a ticket in each status the vendor can move. */
export const NEXT_STEP = {
  ASSIGNED:    { label: "Start work",    icon: Play,  className: "" },
  IN_PROGRESS: { label: "Mark resolved", icon: Check, className: "bg-emerald-600 text-white hover:bg-emerald-700 focus-visible:ring-emerald-600/30" },
};

/** "Tower A · Floor 3 · 304", or the resident's free-text apartment. */
export function ticketLocation(t, { withFloor = true } = {}) {
  const parts = [
    t.tower_name,
    withFloor && t.floor_number != null ? `Floor ${t.floor_number}` : null,
    t.unit_number,
  ].filter(Boolean);
  return parts.join(" · ") || t.resident_apartment || "";
}

/**
 * Fired after the vendor moves a ticket, so VendorLayout re-counts the new
 * jobs in its bell and sidebar badge without waiting for its 30s poll.
 */
export const VENDOR_TICKETS_CHANGED = "nexso:vendor-tickets-changed";

function errorText(err) {
  if (err?.status === 0) return "Could not reach the server. Check your connection.";
  return err?.data?.message || "Couldn't update the ticket. Please try again.";
}

/**
 * useAdvanceTicket — the vendor's one write. `advance(ticket)` asks for
 * confirmation where needed, calls the API and resolves to
 * `{ ticket }` (the updated row), `{ error }`, or `{ cancelled: true }`.
 * Render `confirmDialog` once in the page.
 */
export function useAdvanceTicket() {
  const [confirm, confirmDialog] = useConfirm();
  const [pendingId, setPendingId] = React.useState(null);
  // A ref as well as state, so a double tap can't fire two requests before
  // the re-render disables the button.
  const pendingRef = React.useRef(null);

  const advance = React.useCallback(async (t) => {
    if (pendingRef.current != null || !NEXT_STEP[t.status]) return { cancelled: true };

    if (t.status === "IN_PROGRESS") {
      const ok = await confirm({
        title: `Mark ${t.ticket_id || `#${t.id}`} resolved?`,
        description: "The resident will get a WhatsApp saying the job is done. You can't undo this.",
        confirmText: "Mark resolved",
      });
      if (!ok) return { cancelled: true };
    }

    pendingRef.current = t.id;
    setPendingId(t.id);
    try {
      const data = await api.vendorPortal.updateStatus(t.id);
      window.dispatchEvent(new Event(VENDOR_TICKETS_CHANGED));
      return { ticket: data.ticket };
    } catch (err) {
      return { error: errorText(err) };
    } finally {
      pendingRef.current = null;
      setPendingId(null);
    }
  }, [confirm]);

  return { advance, pendingId, confirmDialog };
}

/** The Start work / Mark resolved button. Renders nothing for other statuses. */
export function NextStepButton({ t, pending, onClick, size = "default", className }) {
  const step = NEXT_STEP[t.status];
  if (!step) return null;
  const Icon = pending ? LoaderCircle : step.icon;
  return (
    <Button
      type="button"
      size={size}
      onClick={onClick}
      disabled={pending}
      className={cn(step.className, className)}
    >
      <Icon className={cn(pending && "animate-spin")} aria-hidden="true" />
      {pending ? "Updating…" : step.label}
    </Button>
  );
}

// ── Sheet ───────────────────────────────────────────────────────────────────

/** The line under the current step of the lifecycle, worded for the vendor. */
function vendorProgress(t) {
  switch (t.status) {
    case "OPEN":        return "Not assigned to you yet.";
    case "ASSIGNED":    return "Yours to do. Press Start work when you begin, travelling to site included.";
    case "IN_PROGRESS": return "You're on it. Press Mark resolved once the job is finished.";
    case "RESOLVED":    return "Done on your side. Waiting to be signed off.";
    case "CLOSED":      return "Signed off. Nothing more is needed from you.";
    default:            return null;
  }
}

const DONE_LINE = {
  RESOLVED: "Resolved. Nothing more for you to do; it's waiting to be signed off.",
  CLOSED:   "Closed and signed off. Nothing more for you to do.",
};

function Detail({ label, children }) {
  return (
    <div className="grid grid-cols-[7.5rem_1fr] gap-3 py-2.5 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words text-foreground">{children}</dd>
    </div>
  );
}

function SectionTitle({ icon: Icon, children }) {
  return (
    <h3 className="mb-3 flex items-center gap-1.5 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
      {Icon && <Icon className="size-3.5" aria-hidden="true" />}
      {children}
    </h3>
  );
}

function ResidentContact({ t }) {
  const digits = t.resident_whatsapp ? t.resident_whatsapp.replace(/\D/g, "") : "";

  return (
    <section>
      <SectionTitle icon={UserRound}>Resident</SectionTitle>
      <p className="text-sm font-medium text-foreground">{t.resident_name || "Name not on record"}</p>
      {digits ? (
        <>
          <p className="mt-0.5 text-sm text-muted-foreground tabular-nums">{t.resident_whatsapp}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button asChild size="sm" className="bg-emerald-600 text-white hover:bg-emerald-700">
              <a href={`https://wa.me/${digits}`} target="_blank" rel="noopener noreferrer">
                <MessageCircle aria-hidden="true" />
                Chat on WhatsApp
              </a>
            </Button>
            <Button asChild size="sm" variant="outline">
              {/* wa.me needs the country code, so a stored number normally has
                  it; a bare 10-digit one dials as a local number. */}
              <a href={digits.length > 10 ? `tel:+${digits}` : `tel:${digits}`}>
                <Phone aria-hidden="true" />
                Call
              </a>
            </Button>
          </div>
        </>
      ) : (
        <p className="mt-1 text-sm text-muted-foreground">
          No WhatsApp number on record. Ask the society office for a contact.
        </p>
      )}
    </section>
  );
}

export function VendorTicketSheet({ ticket: t, open, onOpenChange, pending, error, onAdvance }) {
  const location = t ? ticketLocation(t) : "";

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full gap-0 sm:max-w-md">
        {t && (
          <>
            <SheetHeader className="gap-2 border-b p-6 pr-12">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs text-muted-foreground">{t.ticket_id || `#${t.id}`}</span>
                <TicketStatusBadge status={t.status} />
                {isHighPriority(t) && <HighPriorityTag />}
              </div>
              <SheetTitle className="text-xl font-semibold tracking-tight">{t.category}</SheetTitle>
              <SheetDescription>
                {t.society_name || "Society not on record"} · raised {ticketAge(t.created_at).toLowerCase()}
              </SheetDescription>
            </SheetHeader>

            <div className="flex-1 space-y-6 overflow-y-auto p-6">
              <section>
                <SectionTitle>The problem</SectionTitle>
                <p className="text-sm leading-relaxed whitespace-pre-wrap text-foreground">
                  {t.description || <span className="text-muted-foreground italic">No description was given.</span>}
                </p>
              </section>

              <section className="rounded-lg border bg-muted/40 p-4">
                <SectionTitle icon={MapPin}>Where to go</SectionTitle>
                <p className="text-sm font-medium text-foreground">{t.society_name || "Society not on record"}</p>
                <p className="mt-0.5 text-sm text-muted-foreground">{location || "No unit on record"}</p>
              </section>

              <ResidentContact t={t} />

              <Separator />

              <section>
                <SectionTitle>Progress</SectionTitle>
                <TicketLifecycle t={t} describe={vendorProgress} />
              </section>

              <Separator />

              <dl className="-my-2.5 divide-y">
                <Detail label="Priority">
                  <span className={cn(isHighPriority(t) && "font-medium text-rose-700")}>
                    {t.priority ? t.priority.charAt(0) + t.priority.slice(1).toLowerCase() : "—"}
                  </span>
                </Detail>
                <Detail label="Raised on">{formatDateTime(t.created_at)}</Detail>
                <Detail label="Last update">{formatDateTime(t.updated_at)}</Detail>
              </dl>
            </div>

            <div className="grid gap-3 border-t bg-muted/30 px-6 py-4">
              <FormError message={error} />
              {NEXT_STEP[t.status] ? (
                <>
                  <NextStepButton t={t} pending={pending} onClick={() => onAdvance(t)} className="h-10 w-full" />
                  <p className="text-center text-xs text-muted-foreground">
                    The resident gets a WhatsApp update. This step can't be undone.
                  </p>
                </>
              ) : (
                <p className="text-center text-sm text-muted-foreground">
                  {DONE_LINE[t.status] || "No actions available."}
                </p>
              )}
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
