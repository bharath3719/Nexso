/**
 * AdminTicketSheet.jsx
 * ─────────────────────
 * The ticket slide-over for Nexso staff, shared by the Dashboard and the
 * Complaints page: the read-only TicketDetailSheet with an assign / status form
 * in its footer. Also home to the data hooks both pages use.
 *
 * Who moves a ticket (guide/guideContent.js says the same):
 *   admin   OPEN → ASSIGNED (with a vendor), and RESOLVED → CLOSED
 *   vendor  ASSIGNED → IN_PROGRESS → RESOLVED, from their own portal
 * The admin may also nudge ASSIGNED / IN_PROGRESS forward on a vendor's behalf.
 * NEXT_STATUS mirrors rolePermissions[SOCIETY_ADMIN] in
 * backend/src/utils/stateMachine.js, which PATCH /api/tickets/:id enforces.
 */

import * as React from "react";
import { LoaderCircle, Lock } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Combobox } from "@/components/blocks/Combobox";
import { Field, FormError } from "@/components/blocks/Field";
import { SimpleSelect } from "@/components/blocks/SimpleSelect";
import { TICKET_STATUS } from "@/components/blocks/TicketStatusBadge";
import { TicketDetailSheet } from "@/components/blocks/TicketDetailSheet";
import { getErrMsg } from "@/components/shared/ErrorBanner";
import { api } from "@/services/api";

/** Fired after a save so the sidebar badge re-counts at once (AdminLayout.jsx). */
export const ADMIN_TICKETS_CHANGED = "nexso:admin-tickets-changed";

const LIMIT = 200;

export const NEXT_STATUS = {
  OPEN:        ["ASSIGNED"],
  ASSIGNED:    ["IN_PROGRESS", "RESOLVED"],
  IN_PROGRESS: ["RESOLVED"],
  RESOLVED:    ["CLOSED"],
  CLOSED:      [],
};

// ── Data ────────────────────────────────────────────────────────────────────

/**
 * The latest 200 tickets (the API's cap), refreshed every `pollMs` without
 * blanking the page: `loading` is true only until the first response.
 */
export function useAdminTickets({ pollMs = 0 } = {}) {
  const [tickets, setTickets] = React.useState(null);
  const [error, setError] = React.useState("");
  const [refreshing, setRefreshing] = React.useState(false);
  const requestId = React.useRef(0);

  const load = React.useCallback(async () => {
    const id = ++requestId.current;
    try {
      const data = await api.tickets.list({ limit: LIMIT });
      if (id !== requestId.current) return;
      setTickets(data.tickets || []);
      setError("");
    } catch (err) {
      if (id === requestId.current) setError(getErrMsg(err, "Failed to load tickets."));
    }
  }, []);

  React.useEffect(() => {
    load();
    if (!pollMs) return undefined;
    const interval = setInterval(load, pollMs);
    return () => clearInterval(interval);
  }, [load, pollMs]);

  // A reload the user asked for shows a spinner; background polls don't.
  const reload = React.useCallback(async () => {
    setRefreshing(true);
    try { await load(); } finally { setRefreshing(false); }
  }, [load]);

  // Put a saved ticket in place straight away; the next poll confirms it.
  const replace = React.useCallback((ticket) => {
    setTickets((prev) => (prev || []).map((t) => (t.id === ticket.id ? { ...t, ...ticket } : t)));
  }, []);

  return { tickets: tickets || [], loading: tickets === null && !error, refreshing, error, reload, replace, limit: LIMIT };
}

/** Every vendor, for the assign picker and the verification count. */
export function useVendors() {
  const [vendors, setVendors] = React.useState([]);
  React.useEffect(() => {
    let cancelled = false;
    api.vendors.list({ limit: 200 })
      .then((d) => { if (!cancelled) setVendors(d.vendors || []); })
      .catch(() => { /* the picker just shows "Unassigned" */ });
    return () => { cancelled = true; };
  }, []);
  return vendors;
}

// ── Sheet ───────────────────────────────────────────────────────────────────

function describeForAdmin(t) {
  const vendor = t.vendor_name || "The vendor";
  switch (t.status) {
    case "OPEN":        return "Waiting for you to assign a vendor.";
    case "ASSIGNED":    return `${vendor} has the job but hasn't started yet.`;
    case "IN_PROGRESS": return `${vendor} is working on it.`;
    case "RESOLVED":    return `${vendor} says it's done. Close it once the resident is happy.`;
    case "CLOSED":      return "Closed. Nothing left to do.";
    default:            return null;
  }
}

/**
 * Grouped by verification so a verified vendor is the obvious pick. Inactive
 * vendors are left out, except the one already on the ticket: dropping it
 * would make Save silently unassign.
 */
const VENDOR_GROUPS = [
  { label: "Verified",               test: (s) => s === "APPROVED" },
  { label: "Awaiting verification",  test: (s) => s === "VERIFICATION_PENDING" || !s },
  { label: "Suspended or rejected",  test: (s) => s === "SUSPENDED" || s === "REJECTED" },
];

function vendorGroups(vendors, currentId) {
  const toOption = (v) => ({
    value: String(v.id),
    label: v.name || v.business_name || `Vendor ${v.id}`,
    description: (v.categories || []).join(", ") || "No trades set",
  });
  const usable = vendors.filter((v) => v.active !== false || String(v.id) === currentId);

  return [
    { options: [{ value: "", label: "Unassigned" }] },
    ...VENDOR_GROUPS.map((g) => ({
      label: g.label,
      options: usable.filter((v) => g.test(v.verification_status)).map(toOption),
    })),
  ].filter((g) => g.options.length > 0);
}

function ManageForm({ ticket: t, vendors, onSaved }) {
  const originalVendor = t.vendor_id != null ? String(t.vendor_id) : "";
  const [status, setStatus] = React.useState(t.status);
  const [vendorId, setVendorId] = React.useState(originalVendor);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState("");

  const groups = React.useMemo(() => vendorGroups(vendors, originalVendor), [vendors, originalVendor]);
  const vendorName = (id) => groups.flatMap((g) => g.options).find((o) => o.value === id)?.label;

  const statusOptions = [t.status, ...(NEXT_STATUS[t.status] || [])].map((s) => ({
    value: s,
    label: s === t.status ? `${TICKET_STATUS[s]?.label ?? s} (current)` : TICKET_STATUS[s]?.label ?? s,
  }));

  const vendorChanged = vendorId !== originalVendor;
  const dirty = status !== t.status || vendorChanged;

  // Picking a vendor for an Open ticket is the assignment, so move the status
  // with it; clearing the vendor again puts it back.
  const pickVendor = (v) => {
    setVendorId(v);
    setError("");
    if (t.status === "OPEN") setStatus(v ? "ASSIGNED" : "OPEN");
  };

  let notice = "";
  if (vendorChanged && vendorId) notice = `${vendorName(vendorId)} and the resident are notified on WhatsApp.`;
  else if (status !== t.status) notice = "The resident gets a WhatsApp update.";

  const save = async (e) => {
    e.preventDefault();
    if (status === "ASSIGNED" && !vendorId) { setError("Pick a vendor to assign this ticket to."); return; }
    setSaving(true);
    setError("");
    try {
      const data = await api.tickets.update(t.id, { status, vendor_id: vendorId || null });
      window.dispatchEvent(new Event(ADMIN_TICKETS_CHANGED));
      onSaved(data.ticket);
    } catch (err) {
      setError(err.code === "invalid_transition"
        ? `A ticket can't move from ${TICKET_STATUS[t.status]?.label ?? t.status} to ${TICKET_STATUS[status]?.label ?? status}.`
        : getErrMsg(err, "Couldn't save the ticket. Please try again."));
    } finally {
      setSaving(false);
    }
  };

  if (t.status === "CLOSED") {
    return (
      <p className="flex items-center gap-2 border-t bg-muted/50 px-6 py-4 text-xs text-muted-foreground">
        <Lock className="size-3.5 shrink-0" aria-hidden="true" />
        This ticket is closed. Nothing more can be changed.
      </p>
    );
  }

  return (
    <form onSubmit={save} className="grid gap-4 border-t bg-muted/40 px-6 py-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Vendor" htmlFor="ats-vendor">
          <Combobox
            id="ats-vendor"
            value={vendorId}
            onValueChange={pickVendor}
            groups={groups}
            placeholder="Unassigned"
            searchPlaceholder="Search name or trade…"
            emptyText="No vendor matches."
          />
        </Field>
        <Field label="Status" htmlFor="ats-status">
          <SimpleSelect
            id="ats-status"
            value={status}
            onValueChange={(v) => { setStatus(v); setError(""); }}
            options={statusOptions}
          />
        </Field>
      </div>

      <FormError message={error} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="min-w-0 flex-1 text-xs text-muted-foreground" aria-live="polite">{notice}</p>
        <Button type="submit" disabled={!dirty || saving}>
          {saving && <LoaderCircle className="animate-spin" aria-hidden="true" />}
          {saving ? "Saving…" : "Save changes"}
        </Button>
      </div>
    </form>
  );
}

/**
 * `onSaved(ticket)` gets the updated row from PATCH /api/tickets/:id; the sheet
 * closes itself afterwards.
 */
export function AdminTicketSheet({ ticket, open, onOpenChange, vendors, onSaved }) {
  return (
    <TicketDetailSheet
      ticket={ticket}
      open={open}
      onOpenChange={onOpenChange}
      describe={describeForAdmin}
      footer={ticket && (
        // keyed so reopening a ticket (or a refreshed copy of it) starts clean
        <ManageForm
          key={`${ticket.id}:${ticket.status}:${ticket.vendor_id ?? ""}:${open}`}
          ticket={ticket}
          vendors={vendors}
          onSaved={(updated) => { onSaved?.(updated); onOpenChange(false); }}
        />
      )}
    />
  );
}
