/**
 * ResidentEvents.jsx
 * ───────────────────
 * Society events, upcoming then past, with an RSVP control on each upcoming
 * one. Changing an RSVP moves the resident's count from the old answer to the
 * new one locally, so the totals stay right without a reload.
 */

import * as React from "react";
import { CalendarDays, Check, CircleHelp, X } from "lucide-react";
import { cn } from "cn";

import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/blocks/EmptyState";
import { EventDateTile, EventWhenWhere, isPastEvent } from "@/components/blocks/EventParts";
import { PageHeader } from "@/components/blocks/PageHeader";
import { ErrorBanner, getErrMsg } from "@/components/shared/ErrorBanner";
import { api } from "@/services/api";

const RSVP_OPTIONS = [
  {
    key: "YES", label: "Going", count: "rsvp_yes", icon: Check,
    chip: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
    on: "border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-600/90",
  },
  {
    key: "MAYBE", label: "Maybe", count: "rsvp_maybe", icon: CircleHelp,
    chip: "bg-amber-50 text-amber-700 ring-amber-600/20",
    on: "border-amber-500 bg-amber-500 text-white hover:bg-amber-500/90",
  },
  {
    key: "NO", label: "Not going", count: "rsvp_no", icon: X,
    chip: "bg-rose-50 text-rose-700 ring-rose-600/20",
    on: "border-rose-600 bg-rose-600 text-white hover:bg-rose-600/90",
  },
];

// ── Event card ──────────────────────────────────────────────────────────────

function RsvpControl({ event, onRsvp, busy }) {
  return (
    <div role="group" aria-label={`Your RSVP for ${event.title}`} className="grid grid-cols-3 gap-2">
      {RSVP_OPTIONS.map((opt) => {
        const active = event.my_response === opt.key;
        const Icon = opt.icon;
        return (
          <button
            key={opt.key}
            type="button"
            aria-pressed={active}
            onClick={() => !active && onRsvp(event.id, opt.key)}
            disabled={busy}
            className={cn(
              "inline-flex h-9 min-w-0 items-center justify-center gap-1.5 rounded-lg border px-2 text-sm font-medium transition-colors",
              "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:outline-none disabled:opacity-60",
              active ? opt.on : "bg-card text-foreground/80 shadow-xs hover:bg-accent hover:text-accent-foreground",
            )}
          >
            <Icon className="size-4 shrink-0" aria-hidden="true" />
            <span className="truncate">{opt.label}</span>
            <span className={cn("tabular-nums", active ? "text-white/80" : "text-muted-foreground")}>
              {Number(event[opt.count]) || 0}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function RsvpTotals({ event }) {
  const mine = RSVP_OPTIONS.find((o) => o.key === event.my_response);
  return (
    <div className="flex flex-wrap items-center gap-2">
      {RSVP_OPTIONS.map((r) => (
        <span key={r.key} className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset", r.chip)}>
          {r.label}
          <span className="font-semibold tabular-nums">{Number(event[r.count]) || 0}</span>
        </span>
      ))}
      <span className="text-xs text-muted-foreground">
        Event ended{mine ? ` · you said ${mine.label.toLowerCase()}` : ""}
      </span>
    </div>
  );
}

function EventCard({ event, onRsvp, submitting }) {
  const past = isPastEvent(event.event_date);

  return (
    <Card className={cn("gap-0 p-4 sm:p-5", past && "bg-card/70")}>
      <div className="flex gap-4">
        <EventDateTile iso={event.event_date} muted={past} />

        <div className="min-w-0 flex-1">
          <h3 className={cn("text-base font-semibold leading-snug", past ? "text-foreground/70" : "text-foreground")}>
            {event.title}
          </h3>
          <EventWhenWhere iso={event.event_date} location={event.location} className="mt-1" />

          {event.description && (
            <p className="mt-3 text-sm leading-relaxed whitespace-pre-line text-foreground/80">{event.description}</p>
          )}
        </div>
      </div>

      <div className="mt-4 border-t pt-4">
        {past
          ? <RsvpTotals event={event} />
          : <RsvpControl event={event} onRsvp={onRsvp} busy={submitting === event.id} />}
      </div>
    </Card>
  );
}

function EventsSkeleton() {
  return (
    <div className="grid gap-4 @3xl/page:grid-cols-2">
      {Array.from({ length: 4 }, (_, i) => (
        <Card key={i} className="gap-4 p-5">
          <div className="flex gap-4">
            <Skeleton className="h-14 w-14 rounded-lg" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-48 max-w-full" />
              <Skeleton className="h-3 w-64 max-w-full" />
            </div>
          </div>
          <Skeleton className="h-9 w-full rounded-lg" />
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

// ── Page ────────────────────────────────────────────────────────────────────

export function ResidentEvents() {
  const [events, setEvents] = React.useState([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [submitting, setSubmitting] = React.useState(null);

  const load = React.useCallback(() => {
    setLoading(true);
    api.resident.events.list()
      .then((d) => { setEvents(d.events || []); setError(""); })
      .catch((e) => setError(getErrMsg(e, "Failed to load events.")))
      .finally(() => setLoading(false));
  }, []);

  React.useEffect(() => { load(); }, [load]);

  async function handleRsvp(eventId, response) {
    setSubmitting(eventId);
    try {
      await api.resident.events.rsvp(eventId, response);
      setEvents((evs) => evs.map((e) => {
        if (e.id !== eventId) return e;
        const prev = e.my_response;
        const next = { ...e, my_response: response };
        if (prev) {
          next[`rsvp_${prev.toLowerCase()}`] = Math.max(0, Number(e[`rsvp_${prev.toLowerCase()}`] || 0) - 1);
        }
        next[`rsvp_${response.toLowerCase()}`] = Number(e[`rsvp_${response.toLowerCase()}`] || 0) + 1;
        return next;
      }));
    } catch (err) {
      setError(getErrMsg(err, "Failed to update RSVP."));
    } finally {
      setSubmitting(null);
    }
  }

  // Soonest upcoming first; most recent past first.
  const { upcoming, past } = React.useMemo(() => {
    const u = [], p = [];
    for (const e of events) (isPastEvent(e.event_date) ? p : u).push(e);
    u.sort((a, b) => new Date(a.event_date) - new Date(b.event_date));
    p.sort((a, b) => new Date(b.event_date) - new Date(a.event_date));
    return { upcoming: u, past: p };
  }, [events]);

  return (
    <div className="nx-ui @container/page mx-auto flex w-full max-w-7xl flex-col gap-6">
      <PageHeader title="Events" description="What's happening in your society. Let the organisers know if you're coming." />

      <ErrorBanner message={error} onRetry={load} />

      {loading && events.length === 0 ? (
        <EventsSkeleton />
      ) : events.length === 0 ? (
        !error && (
          <Card className="py-0">
            <EmptyState icon={CalendarDays} title="No events scheduled">
              When your secretary plans one, it shows up here.
            </EmptyState>
          </Card>
        )
      ) : (
        <>
          {upcoming.length > 0 ? (
            <Section title="Upcoming" count={upcoming.length}>
              {upcoming.map((ev) => <EventCard key={ev.id} event={ev} onRsvp={handleRsvp} submitting={submitting} />)}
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
              {past.map((ev) => <EventCard key={ev.id} event={ev} onRsvp={handleRsvp} submitting={submitting} />)}
            </Section>
          )}
        </>
      )}
    </div>
  );
}
