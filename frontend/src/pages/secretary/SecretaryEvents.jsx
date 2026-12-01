/**
 * SecretaryEvents.jsx
 * ────────────────────
 * Society events: create, list (upcoming first, then past) and delete.
 * Residents RSVP from their portal; the counts show on each card.
 */

import * as React from "react";
import { CalendarDays, LoaderCircle, Plus, Trash2 } from "lucide-react";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useConfirm } from "@/components/blocks/ConfirmDialog";
import { DateTimePicker, nowLocalDateTime } from "@/components/blocks/DatePicker";
import { EmptyState } from "@/components/blocks/EmptyState";
import { EventDateTile, EventWhenWhere, isPastEvent as isPast } from "@/components/blocks/EventParts";
import { Field, FormError } from "@/components/blocks/Field";
import { PageHeader } from "@/components/blocks/PageHeader";
import { ErrorBanner, getErrMsg } from "@/components/shared/ErrorBanner";
import { api } from "@/services/api";

// ── Event card ──────────────────────────────────────────────────────────────

const RSVP = [
  { key: "rsvp_yes",   label: "Going",     cls: "bg-emerald-50 text-emerald-700 ring-emerald-600/20" },
  { key: "rsvp_maybe", label: "Maybe",     cls: "bg-amber-50 text-amber-700 ring-amber-600/20" },
  { key: "rsvp_no",    label: "Not going", cls: "bg-rose-50 text-rose-700 ring-rose-600/20" },
];

function EventCard({ event, onDelete, deleting }) {
  const past = isPast(event.event_date);
  const busy = deleting === event.id;

  return (
    <Card className={cn("gap-0 p-4 sm:p-5", past && "bg-card/70")}>
      <div className="flex gap-4">
        <EventDateTile iso={event.event_date} muted={past} />

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h3 className={cn("text-base font-semibold leading-snug", past ? "text-foreground/70" : "text-foreground")}>
              {event.title}
            </h3>
            <Button
              variant="ghost"
              size="icon-sm"
              className="-mt-1 -mr-2 shrink-0 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
              onClick={() => onDelete(event)}
              disabled={busy}
              aria-label={`Delete ${event.title}`}
            >
              {busy ? <LoaderCircle className="animate-spin" /> : <Trash2 />}
            </Button>
          </div>

          <EventWhenWhere iso={event.event_date} location={event.location} className="mt-1" />

          {event.description && (
            <p className="mt-3 text-sm leading-relaxed whitespace-pre-line text-foreground/80">{event.description}</p>
          )}

          <div className="mt-3 flex flex-wrap gap-2">
            {RSVP.map((r) => (
              <span key={r.key} className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset", r.cls)}>
                {r.label}
                <span className="font-semibold tabular-nums">{event[r.key] || 0}</span>
              </span>
            ))}
          </div>
        </div>
      </div>
    </Card>
  );
}

function EventsSkeleton() {
  return (
    <div className="grid gap-4 @3xl/page:grid-cols-2">
      {Array.from({ length: 4 }, (_, i) => (
        <Card key={i} className="flex-row gap-4 p-5">
          <Skeleton className="h-14 w-14 rounded-lg" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-48" />
            <Skeleton className="h-3 w-64 max-w-full" />
            <Skeleton className="h-5 w-56 rounded-full" />
          </div>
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

// ── New event dialog ────────────────────────────────────────────────────────

const DEFAULT_FORM = { title: "", description: "", event_date: "", location: "" };

function NewEventDialog({ open, onOpenChange, onCreated }) {
  const [form, setForm] = React.useState(DEFAULT_FORM);
  const [formError, setFormError] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (open) { setForm(DEFAULT_FORM); setFormError(""); }
  }, [open]);

  const set = (key) => (e) => setForm((s) => ({ ...s, [key]: e.target.value }));

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError("");
    if (!form.title.trim()) { setFormError("Title is required."); return; }
    if (!form.event_date)   { setFormError("Event date is required."); return; }
    if (isPast(form.event_date)) { setFormError("Pick a date and time in the future."); return; }

    setSaving(true);
    try {
      await api.secretary.events.create(form);
      onOpenChange(false);
      onCreated();
    } catch (err) {
      setFormError(getErrMsg(err, "Failed to create event."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !saving && onOpenChange(o)}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>New event</DialogTitle>
          <DialogDescription>Residents see it in their portal and can RSVP.</DialogDescription>
        </DialogHeader>

        <form id="new-event" onSubmit={handleSubmit} className="grid gap-4">
          <FormError message={formError} />
          <Field label="Title" htmlFor="ev-title" required>
            <Input id="ev-title" value={form.title} onChange={set("title")} disabled={saving} placeholder="Diwali get-together" autoFocus />
          </Field>
          <Field label="Date & time" htmlFor="ev-date" required>
            <DateTimePicker
              id="ev-date"
              value={form.event_date}
              onChange={(v) => setForm((s) => ({ ...s, event_date: v }))}
              min={nowLocalDateTime()}
              defaultTime="18:00"
              disabled={saving}
            />
          </Field>
          <Field label="Location" htmlFor="ev-location">
            <Input id="ev-location" value={form.location} onChange={set("location")} disabled={saving} placeholder="Clubhouse" />
          </Field>
          <Field label="Description" htmlFor="ev-desc">
            <Textarea id="ev-desc" value={form.description} onChange={set("description")} disabled={saving} rows={3} className="min-h-20" />
          </Field>
        </form>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>Cancel</Button>
          <Button type="submit" form="new-event" disabled={saving}>
            {saving && <LoaderCircle className="animate-spin" />}
            {saving ? "Creating…" : "Create event"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Page ────────────────────────────────────────────────────────────────────

export function SecretaryEvents() {
  const [events,   setEvents]   = React.useState([]);
  const [loading,  setLoading]  = React.useState(true);
  const [error,    setError]    = React.useState("");
  const [creating, setCreating] = React.useState(false);
  const [deleting, setDeleting] = React.useState(null);
  const [confirm, confirmDialog] = useConfirm();

  const load = React.useCallback(() => {
    setLoading(true);
    api.secretary.events.list()
      .then((d) => { setEvents(d.events || []); setError(""); })
      .catch((e) => setError(getErrMsg(e, "Failed to load events.")))
      .finally(() => setLoading(false));
  }, []);

  React.useEffect(() => { load(); }, [load]);

  async function handleDelete(ev) {
    const ok = await confirm({
      title: `Delete “${ev.title}”?`,
      description: "Its RSVPs will be removed too. This can't be undone.",
      confirmText: "Delete event",
      destructive: true,
    });
    if (!ok) return;
    setDeleting(ev.id);
    try {
      await api.secretary.events.delete(ev.id);
      load();
    } catch (err) {
      setError(getErrMsg(err, "Failed to delete event."));
    } finally {
      setDeleting(null);
    }
  }

  const upcoming = events
    .filter((e) => !isPast(e.event_date))
    .sort((a, b) => new Date(a.event_date) - new Date(b.event_date));
  const past = events
    .filter((e) => isPast(e.event_date))
    .sort((a, b) => new Date(b.event_date) - new Date(a.event_date));

  const newButton = (
    <Button onClick={() => setCreating(true)}>
      <Plus aria-hidden="true" />
      New event
    </Button>
  );

  return (
    <div className="nx-ui @container/page mx-auto flex w-full max-w-7xl flex-col gap-6">
      <PageHeader title="Events" description="Plan society events and see who's coming." actions={newButton} />

      <ErrorBanner message={error} onRetry={load} />

      {loading && events.length === 0 ? (
        <EventsSkeleton />
      ) : events.length === 0 ? (
        <Card className="py-0">
          <EmptyState icon={CalendarDays} title="No events yet" action={newButton}>
            Create one and residents can RSVP from their portal.
          </EmptyState>
        </Card>
      ) : (
        <>
          {upcoming.length > 0 ? (
            <Section title="Upcoming" count={upcoming.length}>
              {upcoming.map((ev) => <EventCard key={ev.id} event={ev} onDelete={handleDelete} deleting={deleting} />)}
            </Section>
          ) : (
            <Card className="py-0">
              <EmptyState icon={CalendarDays} title="Nothing coming up" className="py-10">
                Past events are listed below.
              </EmptyState>
            </Card>
          )}
          {past.length > 0 && (
            <Section title="Past" count={past.length}>
              {past.map((ev) => <EventCard key={ev.id} event={ev} onDelete={handleDelete} deleting={deleting} />)}
            </Section>
          )}
        </>
      )}

      <NewEventDialog open={creating} onOpenChange={setCreating} onCreated={load} />
      {confirmDialog}
    </div>
  );
}
