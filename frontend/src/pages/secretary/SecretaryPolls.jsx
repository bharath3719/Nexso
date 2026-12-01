/**
 * SecretaryPolls.jsx
 * ───────────────────
 * Create polls (2–6 options, optional closing time), list them, open results
 * in a side panel, delete. Residents vote from their portal.
 */

import * as React from "react";
import { ChartColumn, LoaderCircle, Plus, Trash2, Vote, X } from "lucide-react";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { useConfirm } from "@/components/blocks/ConfirmDialog";
import { DateTimePicker, nowLocalDateTime } from "@/components/blocks/DatePicker";
import { EmptyState } from "@/components/blocks/EmptyState";
import { Field, FormError } from "@/components/blocks/Field";
import { PageHeader } from "@/components/blocks/PageHeader";
import { ErrorBanner, getErrMsg } from "@/components/shared/ErrorBanner";
import { api } from "@/services/api";
import { formatDateTime } from "@/utils/formatDate";

const MIN_OPTIONS = 2;
const MAX_OPTIONS = 6;

function isOpen(poll) {
  return !poll.closes_at || new Date(poll.closes_at) > new Date();
}

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

// ── Results sheet ───────────────────────────────────────────────────────────

function PollResults({ pollId }) {
  const [data, setData] = React.useState(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    let live = true;
    setLoading(true);
    api.secretary.polls.results(pollId)
      .then((d) => live && setData(d))
      .catch(() => live && setData(null))
      .finally(() => live && setLoading(false));
    return () => { live = false; };
  }, [pollId]);

  if (loading) {
    return (
      <div className="space-y-5 p-6">
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className="space-y-2">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-2.5 w-full rounded-full" />
          </div>
        ))}
      </div>
    );
  }
  if (!data) {
    return <p className="p-6 text-sm text-destructive">Could not load results. Close the panel and try again.</p>;
  }

  const options = data.options || [];
  const total = options.reduce((s, o) => s + (Number(o.votes) || 0), 0);
  const top = Math.max(0, ...options.map((o) => Number(o.votes) || 0));

  return (
    <div className="space-y-5 p-6">
      <p className="text-sm text-muted-foreground">
        <span className="text-2xl font-semibold text-foreground tabular-nums">{total}</span>{" "}
        {total === 1 ? "vote" : "votes"} so far
      </p>
      <ul className="space-y-4">
        {options.map((opt) => {
          const votes = Number(opt.votes) || 0;
          const pct = total > 0 ? Math.round((votes / total) * 100) : 0;
          const leading = total > 0 && votes === top;
          return (
            <li key={opt.index}>
              <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
                <span className={cn("min-w-0 break-words", leading ? "font-semibold text-foreground" : "text-foreground/80")}>
                  {opt.label}
                </span>
                <span className="shrink-0 text-muted-foreground tabular-nums">
                  {votes} · <span className={cn(leading && "font-semibold text-foreground")}>{pct}%</span>
                </span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-muted" role="presentation">
                <div
                  className={cn("h-full rounded-full transition-[width] duration-500", leading ? "bg-brand-navy" : "bg-brand-sky/60")}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function ResultsSheet({ poll, open, onOpenChange }) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full gap-0 sm:max-w-md">
        {poll && (
          <>
            <SheetHeader className="gap-2 border-b p-6 pr-12">
              <StatusPill open={isOpen(poll)} />
              <SheetTitle className="text-lg leading-snug font-semibold">{poll.question}</SheetTitle>
              <SheetDescription>
                {poll.closes_at
                  ? `${isOpen(poll) ? "Closes" : "Closed"} ${formatDateTime(poll.closes_at)}`
                  : "No closing date"}
              </SheetDescription>
            </SheetHeader>
            <div className="flex-1 overflow-y-auto">
              <PollResults pollId={poll.id} />
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

// ── Poll card ───────────────────────────────────────────────────────────────

function StatusPill({ open }) {
  return (
    <span
      className={cn(
        "inline-flex w-fit items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset",
        open ? "bg-emerald-50 text-emerald-700 ring-emerald-600/20" : "bg-slate-100 text-slate-600 ring-slate-500/20",
      )}
    >
      <span className={cn("size-1.5 rounded-full", open ? "bg-emerald-500" : "bg-slate-400")} aria-hidden="true" />
      {open ? "Open" : "Closed"}
    </span>
  );
}

function PollCard({ poll, onDelete, deleting, onViewResults }) {
  const open = isOpen(poll);
  const votes = Number(poll.total_votes) || 0;
  const busy = deleting === poll.id;

  return (
    <Card className="gap-0 p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <StatusPill open={open} />
          <h3 className="mt-2 text-base leading-snug font-semibold text-foreground">{poll.question}</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {poll.closes_at ? `${open ? "Closes" : "Closed"} ${formatDateTime(poll.closes_at)}` : "No closing date"}
            {" · "}
            <span className="tabular-nums">{plural(votes, "vote")}</span>
          </p>
        </div>
        <Button
          variant="ghost"
          size="icon-sm"
          className="-mt-1 -mr-2 shrink-0 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
          onClick={() => onDelete(poll)}
          disabled={busy}
          aria-label="Delete poll"
        >
          {busy ? <LoaderCircle className="animate-spin" /> : <Trash2 />}
        </Button>
      </div>

      <ul className="mt-3 flex flex-wrap gap-2">
        {(poll.options || []).map((opt, i) => (
          <li key={i} className="rounded-md border bg-muted/50 px-2.5 py-1 text-xs text-foreground/80">{opt}</li>
        ))}
      </ul>

      <div className="mt-4">
        <Button variant="outline" size="sm" onClick={() => onViewResults(poll)}>
          <ChartColumn aria-hidden="true" />
          View results
        </Button>
      </div>
    </Card>
  );
}

// ── New poll dialog ─────────────────────────────────────────────────────────

const DEFAULT_FORM = { question: "", closes_at: "", options: ["", ""] };

function NewPollDialog({ open, onOpenChange, onCreated }) {
  const [form, setForm] = React.useState(DEFAULT_FORM);
  const [formError, setFormError] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const optionRefs = React.useRef([]);
  const focusIndex = React.useRef(null);

  React.useEffect(() => {
    if (open) { setForm(DEFAULT_FORM); setFormError(""); }
  }, [open]);

  // Focus a newly added option once it has rendered.
  React.useEffect(() => {
    if (focusIndex.current != null) {
      optionRefs.current[focusIndex.current]?.focus();
      focusIndex.current = null;
    }
  }, [form.options.length]);

  function setOption(i, val) {
    setForm((s) => ({ ...s, options: s.options.map((o, idx) => (idx === i ? val : o)) }));
  }
  function addOption() {
    if (form.options.length >= MAX_OPTIONS) return;
    focusIndex.current = form.options.length;
    setForm((s) => ({ ...s, options: [...s.options, ""] }));
  }
  function removeOption(i) {
    if (form.options.length <= MIN_OPTIONS) return;
    setForm((s) => ({ ...s, options: s.options.filter((_, idx) => idx !== i) }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError("");
    if (!form.question.trim()) { setFormError("Question is required."); return; }
    const cleanOpts = form.options.map((o) => o.trim()).filter(Boolean);
    if (cleanOpts.length < MIN_OPTIONS) { setFormError("At least 2 non-empty options are required."); return; }
    if (form.closes_at && new Date(form.closes_at) <= new Date()) {
      setFormError("The closing time has to be in the future.");
      return;
    }

    setSaving(true);
    try {
      await api.secretary.polls.create({ question: form.question.trim(), options: cleanOpts, closes_at: form.closes_at || null });
      onOpenChange(false);
      onCreated();
    } catch (err) {
      setFormError(getErrMsg(err, "Failed to create poll."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !saving && onOpenChange(o)}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>New poll</DialogTitle>
          <DialogDescription>Residents vote from their portal. Each resident gets one vote.</DialogDescription>
        </DialogHeader>

        <form id="new-poll" onSubmit={handleSubmit} className="grid gap-5">
          <FormError message={formError} />

          <Field label="Question" htmlFor="poll-q" required>
            <Input
              id="poll-q"
              value={form.question}
              onChange={(e) => setForm((s) => ({ ...s, question: e.target.value }))}
              placeholder="Which colour should we paint the lobby?"
              disabled={saving}
              autoFocus
            />
          </Field>

          <fieldset className="grid gap-2">
            <legend className="mb-2 flex w-full items-baseline justify-between text-sm font-medium text-foreground/90">
              <span>Options <span className="text-destructive" aria-hidden="true">*</span></span>
              <span className="text-xs font-normal text-muted-foreground">{MIN_OPTIONS}–{MAX_OPTIONS}</span>
            </legend>
            {form.options.map((opt, i) => (
              <div key={i} className="flex items-center gap-2">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-medium text-muted-foreground tabular-nums">
                  {i + 1}
                </span>
                <Label htmlFor={`poll-opt-${i}`} className="sr-only">Option {i + 1}</Label>
                <Input
                  id={`poll-opt-${i}`}
                  ref={(el) => { optionRefs.current[i] = el; }}
                  value={opt}
                  onChange={(e) => setOption(i, e.target.value)}
                  placeholder={`Option ${i + 1}`}
                  disabled={saving}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="shrink-0 text-muted-foreground"
                  onClick={() => removeOption(i)}
                  disabled={saving || form.options.length <= MIN_OPTIONS}
                  aria-label={`Remove option ${i + 1}`}
                >
                  <X />
                </Button>
              </div>
            ))}
            {form.options.length < MAX_OPTIONS && (
              <Button type="button" variant="ghost" size="sm" className="ml-6 w-fit text-brand-navy" onClick={addOption} disabled={saving}>
                <Plus aria-hidden="true" />
                Add option
              </Button>
            )}
          </fieldset>

          <Field
            label="Closes"
            htmlFor="poll-closes"
            hint={form.closes_at ? null : "Optional. Without one, the poll stays open until you delete it."}
          >
            <DateTimePicker
              id="poll-closes"
              value={form.closes_at}
              onChange={(v) => setForm((s) => ({ ...s, closes_at: v }))}
              min={nowLocalDateTime()}
              defaultTime="21:00"
              disabled={saving}
            />
            {form.closes_at && (
              <Button
                type="button"
                variant="link"
                size="sm"
                className="h-auto w-fit p-0 text-xs text-muted-foreground"
                onClick={() => setForm((s) => ({ ...s, closes_at: "" }))}
              >
                Remove closing date
              </Button>
            )}
          </Field>
        </form>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>Cancel</Button>
          <Button type="submit" form="new-poll" disabled={saving}>
            {saving && <LoaderCircle className="animate-spin" />}
            {saving ? "Creating…" : "Create poll"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Page ────────────────────────────────────────────────────────────────────

function PollsSkeleton() {
  return (
    <div className="grid gap-4 @3xl/page:grid-cols-2">
      {Array.from({ length: 4 }, (_, i) => (
        <Card key={i} className="gap-3 p-5">
          <Skeleton className="h-5 w-16 rounded-full" />
          <Skeleton className="h-4 w-64 max-w-full" />
          <Skeleton className="h-3 w-40" />
          <div className="flex gap-2"><Skeleton className="h-6 w-20" /><Skeleton className="h-6 w-24" /></div>
        </Card>
      ))}
    </div>
  );
}

export function SecretaryPolls() {
  const [polls,    setPolls]    = React.useState([]);
  const [loading,  setLoading]  = React.useState(true);
  const [error,    setError]    = React.useState("");
  const [creating, setCreating] = React.useState(false);
  const [deleting, setDeleting] = React.useState(null);
  const [resultsPoll, setResultsPoll] = React.useState(null);
  const [resultsOpen, setResultsOpen] = React.useState(false);
  const [confirm, confirmDialog] = useConfirm();

  const load = React.useCallback(() => {
    setLoading(true);
    api.secretary.polls.list()
      .then((d) => { setPolls(d.polls || []); setError(""); })
      .catch((e) => setError(getErrMsg(e, "Failed to load polls.")))
      .finally(() => setLoading(false));
  }, []);

  React.useEffect(() => { load(); }, [load]);

  async function handleDelete(poll) {
    const ok = await confirm({
      title: "Delete this poll?",
      description: `“${poll.question}” and all its votes will be removed. This can't be undone.`,
      confirmText: "Delete poll",
      destructive: true,
    });
    if (!ok) return;
    setDeleting(poll.id);
    try {
      await api.secretary.polls.delete(poll.id);
      load();
    } catch (err) {
      setError(getErrMsg(err, "Failed to delete poll."));
    } finally {
      setDeleting(null);
    }
  }

  const openResults = (p) => { setResultsPoll(p); setResultsOpen(true); };

  const newButton = (
    <Button onClick={() => setCreating(true)}>
      <Plus aria-hidden="true" />
      New poll
    </Button>
  );

  return (
    <div className="nx-ui @container/page mx-auto flex w-full max-w-7xl flex-col gap-6">
      <PageHeader title="Polls" description="Ask residents a question and see how they vote." actions={newButton} />

      <ErrorBanner message={error} onRetry={load} />

      {loading && polls.length === 0 ? (
        <PollsSkeleton />
      ) : polls.length === 0 ? (
        <Card className="py-0">
          <EmptyState icon={Vote} title="No polls yet" action={newButton}>
            Create one to collect resident feedback.
          </EmptyState>
        </Card>
      ) : (
        <div className="grid items-start gap-4 @3xl/page:grid-cols-2">
          {polls.map((p) => (
            <PollCard key={p.id} poll={p} onDelete={handleDelete} deleting={deleting} onViewResults={openResults} />
          ))}
        </div>
      )}

      <NewPollDialog open={creating} onOpenChange={setCreating} onCreated={load} />
      <ResultsSheet poll={resultsPoll} open={resultsOpen} onOpenChange={setResultsOpen} />
      {confirmDialog}
    </div>
  );
}
