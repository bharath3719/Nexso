/**
 * ResidentPolls.jsx
 * ──────────────────
 * Society polls. The resident picks an option and submits; a vote can't be
 * changed from here afterwards, so voting is a two-step pick-then-submit
 * rather than a single click. Results show once a poll closes.
 */

import * as React from "react";
import { Check, LoaderCircle, Lock, Vote } from "lucide-react";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/blocks/EmptyState";
import { PageHeader } from "@/components/blocks/PageHeader";
import { ErrorBanner, getErrMsg } from "@/components/shared/ErrorBanner";
import { api } from "@/services/api";
import { formatDateTime } from "@/utils/formatDate";

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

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

// ── Voting ──────────────────────────────────────────────────────────────────

function VoteForm({ poll, onVote, submitting }) {
  const [choice, setChoice] = React.useState(null);
  const name = `poll-${poll.id}`;

  return (
    <form
      onSubmit={(e) => { e.preventDefault(); if (choice != null) onVote(poll.id, choice); }}
      className="mt-4"
    >
      <fieldset disabled={submitting} className="grid gap-2">
        <legend className="sr-only">{poll.question}</legend>
        {(poll.options || []).map((opt, i) => (
          <label
            key={i}
            className={cn(
              "group flex cursor-pointer items-center gap-3 rounded-lg border bg-card px-3.5 py-2.5 text-sm transition-colors",
              "hover:border-brand-sky/60 hover:bg-accent/50",
              "has-[input:checked]:border-brand-navy has-[input:checked]:bg-brand-navy/5",
              "has-[input:focus-visible]:ring-2 has-[input:focus-visible]:ring-ring",
              "has-[input:disabled]:cursor-default has-[input:disabled]:opacity-60",
            )}
          >
            <input
              type="radio"
              name={name}
              value={i}
              checked={choice === i}
              onChange={() => setChoice(i)}
              className="peer sr-only"
            />
            <span
              aria-hidden="true"
              className="flex size-4 shrink-0 items-center justify-center rounded-full border border-input bg-white peer-checked:border-brand-navy peer-checked:[&>span]:block"
            >
              <span className="hidden size-2 rounded-full bg-brand-navy" />
            </span>
            <span className="min-w-0 break-words text-foreground">{opt}</span>
          </label>
        ))}
      </fieldset>

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={choice == null || submitting}>
          {submitting ? <LoaderCircle className="animate-spin" /> : <Vote aria-hidden="true" />}
          {submitting ? "Submitting…" : "Submit vote"}
        </Button>
        <p className="text-xs text-muted-foreground">You can't change your vote once it's in.</p>
      </div>
    </form>
  );
}

/** Options as a static list, with the resident's own vote marked. */
function OptionList({ poll }) {
  return (
    <ul className="mt-4 grid gap-2">
      {(poll.options || []).map((opt, i) => {
        const mine = Number(poll.my_vote) === i && poll.my_vote != null;
        return (
          <li
            key={i}
            className={cn(
              "flex items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-sm",
              mine ? "border-brand-navy bg-brand-navy/5 font-medium text-foreground" : "bg-muted/40 text-foreground/70",
            )}
          >
            <span className="min-w-0 break-words">{opt}</span>
            {mine && (
              <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-brand-navy">
                <Check className="size-3.5" aria-hidden="true" />
                Your vote
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

// ── Results ─────────────────────────────────────────────────────────────────

// Falls back to the plain option list until (or unless) results arrive.
function ResultsBars({ poll }) {
  const [data, setData] = React.useState(null);

  React.useEffect(() => {
    let live = true;
    if (!api.secretary?.polls?.results) return undefined;
    api.secretary.polls.results(poll.id)
      .then((d) => live && setData(d))
      .catch(() => live && setData(null));
    return () => { live = false; };
  }, [poll.id]);

  if (!data) return <OptionList poll={poll} />;

  const options = data.options || [];
  const total = options.reduce((s, o) => s + (Number(o.votes) || 0), 0);
  const top = Math.max(0, ...options.map((o) => Number(o.votes) || 0));

  return (
    <div className="mt-4 rounded-lg border bg-muted/30 p-4">
      <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
        Final results · <span className="tabular-nums">{plural(total, "vote")}</span>
      </p>
      <ul className="mt-3 space-y-3">
        {options.map((opt) => {
          const votes = Number(opt.votes) || 0;
          const pct = total > 0 ? Math.round((votes / total) * 100) : 0;
          const leading = total > 0 && votes === top;
          const mine = poll.my_vote != null && Number(poll.my_vote) === opt.index;
          return (
            <li key={opt.index}>
              <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
                <span className={cn("min-w-0 break-words", leading ? "font-semibold text-foreground" : "text-foreground/80")}>
                  {opt.label}
                  {mine && <span className="ml-1.5 text-xs font-medium text-brand-navy">(your vote)</span>}
                </span>
                <span className="shrink-0 text-muted-foreground tabular-nums">{pct}%</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-muted" role="presentation">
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

// ── Poll card ───────────────────────────────────────────────────────────────

function PollCard({ poll, onVote, submitting }) {
  const open = poll.is_open;
  const hasVoted = poll.my_vote !== null && poll.my_vote !== undefined;
  const total = Number(poll.total_votes) || 0;

  return (
    <Card className="gap-0 p-4 sm:p-5">
      <StatusPill open={open} />
      <h3 className="mt-2 text-base leading-snug font-semibold text-foreground">{poll.question}</h3>
      <p className="mt-1 text-sm text-muted-foreground">
        <span className="tabular-nums">{plural(total, "vote")}</span>
        {poll.closes_at && ` · ${open ? "Closes" : "Closed"} ${formatDateTime(poll.closes_at)}`}
      </p>

      {!open ? (
        <ResultsBars poll={poll} />
      ) : !hasVoted ? (
        <VoteForm poll={poll} onVote={onVote} submitting={submitting === poll.id} />
      ) : (
        <>
          <OptionList poll={poll} />
          <p className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground">
            <Lock className="size-3.5" aria-hidden="true" />
            Your vote is in. Results are shown when the poll closes.
          </p>
        </>
      )}
    </Card>
  );
}

function PollsSkeleton() {
  return (
    <div className="grid gap-4 @3xl/page:grid-cols-2">
      {Array.from({ length: 2 }, (_, i) => (
        <Card key={i} className="gap-3 p-5">
          <Skeleton className="h-5 w-16 rounded-full" />
          <Skeleton className="h-4 w-64 max-w-full" />
          <Skeleton className="h-3 w-40" />
          <Skeleton className="h-10 w-full rounded-lg" />
          <Skeleton className="h-10 w-full rounded-lg" />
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

export function ResidentPolls() {
  const [polls, setPolls] = React.useState([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [submitting, setSubmitting] = React.useState(null);

  const load = React.useCallback(() => {
    setLoading(true);
    api.resident.polls.list()
      .then((d) => { setPolls(d.polls || []); setError(""); })
      .catch((e) => setError(getErrMsg(e, "Failed to load polls.")))
      .finally(() => setLoading(false));
  }, []);

  React.useEffect(() => { load(); }, [load]);

  async function handleVote(pollId, optionIndex) {
    setSubmitting(pollId);
    try {
      await api.resident.polls.vote(pollId, optionIndex);
      setPolls((ps) => ps.map((p) =>
        p.id !== pollId ? p : { ...p, my_vote: optionIndex, total_votes: Number(p.total_votes || 0) + 1 },
      ));
    } catch (err) {
      setError(getErrMsg(err, "Failed to submit vote."));
    } finally {
      setSubmitting(null);
    }
  }

  const openPolls = polls.filter((p) => p.is_open);
  const closedPolls = polls.filter((p) => !p.is_open);

  return (
    <div className="nx-ui @container/page mx-auto flex w-full max-w-7xl flex-col gap-6">
      <PageHeader title="Polls" description="Have your say on society decisions. One vote per resident." />

      <ErrorBanner message={error} onRetry={load} />

      {loading && polls.length === 0 ? (
        <PollsSkeleton />
      ) : polls.length === 0 ? (
        !error && (
          <Card className="py-0">
            <EmptyState icon={Vote} title="No polls right now">
              When your secretary opens a poll, you can vote on it here.
            </EmptyState>
          </Card>
        )
      ) : (
        <>
          {openPolls.length > 0 && (
            <Section title="Open" count={openPolls.length}>
              {openPolls.map((p) => <PollCard key={p.id} poll={p} onVote={handleVote} submitting={submitting} />)}
            </Section>
          )}
          {closedPolls.length > 0 && (
            <Section title="Closed" count={closedPolls.length}>
              {closedPolls.map((p) => <PollCard key={p.id} poll={p} onVote={handleVote} submitting={submitting} />)}
            </Section>
          )}
        </>
      )}
    </div>
  );
}
