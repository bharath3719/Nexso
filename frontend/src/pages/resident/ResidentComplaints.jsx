/**
 * ResidentComplaints.jsx
 * ───────────────────────
 * The resident's complaints (tickets raised for their unit): raise a new one,
 * and track each through OPEN → ASSIGNED → IN_PROGRESS → RESOLVED → CLOSED.
 *
 * The tracking sheet opens straight away with the list row's data, then loads
 * the activity log from GET /api/resident/complaints/:id.
 */

import * as React from "react";
import { ChevronRight, LoaderCircle, Plus, Wrench } from "lucide-react";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { EmptyState } from "@/components/blocks/EmptyState";
import { Field, FormError } from "@/components/blocks/Field";
import { PageHeader } from "@/components/blocks/PageHeader";
import { SimpleSelect } from "@/components/blocks/SimpleSelect";
import { TicketLifecycle } from "@/components/blocks/TicketDetailSheet";
import { TICKET_STATUS, TicketStatusBadge } from "@/components/blocks/TicketStatusBadge";
import { ErrorBanner, getErrMsg } from "@/components/shared/ErrorBanner";
import { api } from "@/services/api";
import { formatDateShort, formatDateTime } from "@/utils/formatDate";

const CATEGORIES = [
  "Plumbing", "Electrical", "Lift / Elevator", "Housekeeping",
  "Security", "Carpentry", "Common Area", "Other",
];
const CATEGORY_OPTIONS = CATEGORIES.map((c) => ({ value: c, label: c }));

const isDone = (c) => c.status === "RESOLVED" || c.status === "CLOSED";

function actorLabel(role) {
  if (role === "NEXSO_ADMIN")   return "Admin";
  if (role === "SOCIETY_ADMIN") return "Secretary";
  if (role === "VENDOR")        return "Vendor";
  return "System";
}

/** The line under the current step of the lifecycle, worded for the resident. */
function residentProgress(c) {
  const vendor = c.vendor_name || "The vendor";
  switch (c.status) {
    case "OPEN":        return "Waiting for a vendor to be assigned.";
    case "ASSIGNED":    return `${vendor} has been assigned but hasn't started yet.`;
    case "IN_PROGRESS": return `${vendor} is working on it.`;
    case "RESOLVED":    return `${vendor} has marked it done. It closes once it's signed off.`;
    case "CLOSED":      return "Closed. Nothing left to do.";
    default:            return null;
  }
}

/** URGENT is what the resident picks; HIGH is set by the 24-hour escalation. */
function PriorityTag({ priority }) {
  const p = String(priority || "").toUpperCase();
  if (p !== "URGENT" && p !== "HIGH") return null;
  return (
    <span className="shrink-0 rounded-md bg-rose-50 px-1.5 py-px text-[10px] font-semibold tracking-wide text-rose-700 uppercase ring-1 ring-rose-600/15 ring-inset">
      {p === "URGENT" ? "Urgent" : "High"}
    </span>
  );
}

// ── Tracking sheet ──────────────────────────────────────────────────────────

function ActivityTimeline({ complaint, activity }) {
  const events = [
    { label: "Complaint raised", date: complaint.created_at, sub: null },
    ...activity.map((a) => ({
      label: `Moved to ${TICKET_STATUS[a.to_status]?.label.toLowerCase() || a.to_status}`,
      date:  a.created_at,
      sub:   [actorLabel(a.actor_role), a.note].filter(Boolean).join(" · "),
    })),
  ];

  return (
    <ol className="relative">
      {events.map((ev, i) => {
        const last = i === events.length - 1;
        return (
          <li key={i} className="relative flex gap-3 pb-4 last:pb-0">
            {!last && <span aria-hidden="true" className="absolute top-3 left-[5px] h-full w-px bg-border" />}
            <span
              aria-hidden="true"
              className={cn(
                "relative z-10 mt-1.5 size-[11px] shrink-0 rounded-full border-2",
                last ? "border-brand-navy bg-brand-navy" : "border-border bg-card",
              )}
            />
            <div className="min-w-0">
              <p className="text-sm font-medium text-foreground">{ev.label}</p>
              {ev.sub && <p className="mt-0.5 text-sm break-words text-muted-foreground">{ev.sub}</p>}
              <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">{formatDateTime(ev.date)}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function TrackSheet({ open, onOpenChange, complaint: c, activity, loading, failed }) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full gap-0 sm:max-w-md">
        {c && (
          <>
            <SheetHeader className="gap-2 border-b p-6 pr-12">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs text-muted-foreground">{c.ticket_id || `#${c.id}`}</span>
                <TicketStatusBadge status={c.status} />
                <PriorityTag priority={c.priority} />
              </div>
              <SheetTitle className="text-xl font-semibold tracking-tight">{c.category}</SheetTitle>
              <SheetDescription>Raised {formatDateTime(c.created_at)}</SheetDescription>
            </SheetHeader>

            <div className="flex-1 space-y-6 overflow-y-auto p-6">
              <section>
                <h3 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">Your complaint</h3>
                <p className="mt-2 text-sm leading-relaxed whitespace-pre-wrap text-foreground">
                  {c.description || <span className="text-muted-foreground italic">No description was given.</span>}
                </p>
              </section>

              <section>
                <h3 className="mb-3 text-xs font-semibold tracking-wider text-muted-foreground uppercase">Progress</h3>
                <TicketLifecycle t={c} describe={residentProgress} />
              </section>

              <Separator />

              <dl className="grid grid-cols-[7.5rem_1fr] gap-3 text-sm">
                <dt className="text-muted-foreground">Vendor</dt>
                <dd className="min-w-0 text-foreground">
                  {c.vendor_name || <span className="text-muted-foreground italic">Not assigned yet</span>}
                </dd>
              </dl>

              <section>
                <h3 className="mb-3 text-xs font-semibold tracking-wider text-muted-foreground uppercase">Activity</h3>
                {loading ? (
                  <div className="space-y-4">
                    {Array.from({ length: 2 }, (_, i) => (
                      <div key={i} className="flex gap-3">
                        <Skeleton className="mt-1 size-3 rounded-full" />
                        <div className="flex-1 space-y-1.5">
                          <Skeleton className="h-4 w-40" />
                          <Skeleton className="h-3 w-24" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : failed ? (
                  <p className="text-sm text-destructive">Couldn't load the activity for this complaint.</p>
                ) : (
                  <ActivityTimeline complaint={c} activity={activity} />
                )}
              </section>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

// ── Complaint card ──────────────────────────────────────────────────────────

function ComplaintCard({ complaint: c, onTrack }) {
  return (
    <Card className="relative gap-0 p-4 transition-colors hover:border-brand-sky/50 sm:p-5">
      <button
        type="button"
        onClick={() => onTrack(c)}
        aria-label={`Track ${c.category} complaint ${c.ticket_id || c.id}`}
        className="absolute inset-0 z-10 cursor-pointer rounded-xl focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      />
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <h3 className="truncate text-base font-semibold text-foreground">{c.category}</h3>
          <PriorityTag priority={c.priority} />
        </div>
        <TicketStatusBadge status={c.status} />
      </div>

      <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-foreground/80">{c.description}</p>

      <div className="mt-3 flex items-center gap-3 text-xs text-muted-foreground">
        <span className="min-w-0 truncate">
          <span className="font-mono">{c.ticket_id}</span>
          {" · "}
          {formatDateShort(c.created_at)}
          {c.vendor_name && <> · <span className="text-foreground/80">{c.vendor_name}</span></>}
        </span>
        <span className="ml-auto inline-flex shrink-0 items-center gap-0.5 font-medium text-brand-navy">
          Track
          <ChevronRight className="size-3.5" aria-hidden="true" />
        </span>
      </div>
    </Card>
  );
}

function ListSkeleton() {
  return (
    <div className="grid gap-4 @3xl/page:grid-cols-2">
      {Array.from({ length: 4 }, (_, i) => (
        <Card key={i} className="gap-3 p-5">
          <div className="flex justify-between">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-5 w-20 rounded-full" />
          </div>
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-48" />
        </Card>
      ))}
    </div>
  );
}

function Section({ title, count, children }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-sm font-semibold text-muted-foreground">
        {title} <span className="font-normal tabular-nums">({count})</span>
      </h2>
      <div className="grid items-start gap-4 @3xl/page:grid-cols-2">{children}</div>
    </section>
  );
}

// ── Raise complaint dialog ──────────────────────────────────────────────────

const DEFAULT_FORM = { category: CATEGORIES[0], description: "", priority: "NORMAL" };

function RaiseDialog({ open, onOpenChange, onCreated }) {
  const [form, setForm] = React.useState(DEFAULT_FORM);
  const [formError, setFormError] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (open) { setForm(DEFAULT_FORM); setFormError(""); }
  }, [open]);

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError("");
    if (!form.description.trim()) { setFormError("Please describe the issue."); return; }

    setSubmitting(true);
    try {
      await api.resident.complaints.create(form);
      onOpenChange(false);
      onCreated();
    } catch (err) {
      setFormError(getErrMsg(err, "Failed to raise complaint."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !submitting && onOpenChange(o)}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Raise a complaint</DialogTitle>
          <DialogDescription>It goes to your society as a ticket, and you can follow it here.</DialogDescription>
        </DialogHeader>

        <form id="raise-complaint" onSubmit={handleSubmit} className="grid gap-4">
          <FormError message={formError} />
          <Field label="Category" htmlFor="cmp-category" required>
            <SimpleSelect
              id="cmp-category"
              value={form.category}
              onValueChange={(v) => setForm((s) => ({ ...s, category: v }))}
              options={CATEGORY_OPTIONS}
              disabled={submitting}
            />
          </Field>
          <Field label="What's the problem?" htmlFor="cmp-desc" required>
            <Textarea
              id="cmp-desc"
              value={form.description}
              onChange={(e) => setForm((s) => ({ ...s, description: e.target.value }))}
              placeholder="Describe the issue and where it is, e.g. kitchen sink leaking under the counter"
              rows={4}
              className="min-h-24"
              disabled={submitting}
              autoFocus
            />
          </Field>
          <div className="flex items-start justify-between gap-4 rounded-lg border px-4 py-3">
            <div className="grid gap-1">
              <Label htmlFor="cmp-urgent" className="text-sm font-medium">Urgent</Label>
              <p className="text-xs text-muted-foreground">For problems that can't wait, like a burst pipe or a stuck lift.</p>
            </div>
            <Switch
              id="cmp-urgent"
              checked={form.priority === "URGENT"}
              onCheckedChange={(v) => setForm((s) => ({ ...s, priority: v ? "URGENT" : "NORMAL" }))}
              disabled={submitting}
              className="mt-0.5"
            />
          </div>
        </form>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>Cancel</Button>
          <Button type="submit" form="raise-complaint" disabled={submitting}>
            {submitting && <LoaderCircle className="animate-spin" />}
            {submitting ? "Submitting…" : "Submit complaint"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Page ────────────────────────────────────────────────────────────────────

export function ResidentComplaints() {
  const [complaints, setComplaints] = React.useState([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [raising, setRaising] = React.useState(false);

  // Tracking sheet
  const [sheetOpen, setSheetOpen] = React.useState(false);
  const [tracked, setTracked] = React.useState(null);      // complaint shown in the sheet
  const [activity, setActivity] = React.useState([]);
  const [trackLoading, setTrackLoading] = React.useState(false);
  const [trackFailed, setTrackFailed] = React.useState(false);
  const trackSeq = React.useRef(0);

  const load = React.useCallback(() => {
    setLoading(true);
    api.resident.complaints.list()
      .then((d) => { setComplaints(d.complaints || []); setError(""); })
      .catch((e) => setError(getErrMsg(e, "Failed to load complaints.")))
      .finally(() => setLoading(false));
  }, []);

  React.useEffect(() => { load(); }, [load]);

  async function handleTrack(row) {
    const seq = ++trackSeq.current;
    setTracked(row);
    setActivity([]);
    setTrackFailed(false);
    setTrackLoading(true);
    setSheetOpen(true);
    try {
      const d = await api.resident.complaints.get(row.id);
      if (seq !== trackSeq.current) return;
      if (d.complaint) setTracked(d.complaint);
      setActivity(d.activity || []);
    } catch {
      if (seq === trackSeq.current) setTrackFailed(true);
    } finally {
      if (seq === trackSeq.current) setTrackLoading(false);
    }
  }

  const active = complaints.filter((c) => !isDone(c));
  const done = complaints.filter(isDone);

  const raiseButton = (
    <Button onClick={() => setRaising(true)}>
      <Plus aria-hidden="true" />
      Raise complaint
    </Button>
  );

  return (
    <div className="nx-ui @container/page mx-auto flex w-full max-w-7xl flex-col gap-6">
      <PageHeader
        title="My complaints"
        description="Raise maintenance issues for your home and follow each one until it's fixed."
        actions={raiseButton}
      />

      <ErrorBanner message={error} onRetry={load} />

      {loading && complaints.length === 0 ? (
        <ListSkeleton />
      ) : complaints.length === 0 ? (
        !error && (
          <Card className="py-0">
            <EmptyState icon={Wrench} title="No complaints yet" action={raiseButton}>
              Something broken or not working? Raise a complaint and track it here.
            </EmptyState>
          </Card>
        )
      ) : (
        <>
          {active.length > 0 && (
            <Section title="Open" count={active.length}>
              {active.map((c) => <ComplaintCard key={c.id} complaint={c} onTrack={handleTrack} />)}
            </Section>
          )}
          {done.length > 0 && (
            <Section title="Resolved" count={done.length}>
              {done.map((c) => <ComplaintCard key={c.id} complaint={c} onTrack={handleTrack} />)}
            </Section>
          )}
        </>
      )}

      <RaiseDialog open={raising} onOpenChange={setRaising} onCreated={load} />
      <TrackSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        complaint={tracked}
        activity={activity}
        loading={trackLoading}
        failed={trackFailed}
      />
    </div>
  );
}
