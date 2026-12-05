/**
 * GuardDashboard.jsx
 * ───────────────────
 * The gate check: type a visitor's pass code, get a clear allow / don't-allow
 * verdict, and record the entry so the pass can't be used twice. Built for a
 * phone held at the gate: one column, big targets, light surface for daylight.
 *
 * `usable` comes from GET /api/guard/verify (ACTIVE and inside its window);
 * POST /api/guard/passes/:id/use flips the pass to USED.
 */

import * as React from "react";
import {
  CircleCheck, CircleX, Clock, DoorOpen, LoaderCircle, LogOut, RotateCcw, ScanLine, Search,
} from "lucide-react";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { BrandMark } from "@/components/blocks/BrandMark";
import { PassStatusBadge, passUnitLabel } from "@/components/blocks/PassStatusBadge";
import { ErrorBanner } from "@/components/shared/ErrorBanner";
import { api } from "@/services/api";
import { formatDateTime } from "@/utils/formatDate";

const TIME_FMT = new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", hour12: true });

/** The banner at the top of the result: green to admit, red not to. */
function verdictFor(pass, usable, enteredAt) {
  if (enteredAt) {
    return { tone: "allow", icon: CircleCheck, title: "Entry recorded", text: `Let in at ${TIME_FMT.format(enteredAt)}. This pass can't be used again.` };
  }
  if (usable) {
    return { tone: "allow", icon: CircleCheck, title: "Valid pass: allow entry", text: "Check the visitor's name, then record the entry below." };
  }
  switch (pass.status) {
    case "USED":    return { tone: "deny", icon: CircleX, title: "Don't allow: already used", text: "This pass has been used for an entry before." };
    case "EXPIRED": return { tone: "deny", icon: CircleX, title: "Don't allow: expired", text: `It was valid until ${formatDateTime(pass.valid_until)}.` };
    case "REVOKED": return { tone: "deny", icon: CircleX, title: "Don't allow: revoked", text: "The resident cancelled this pass." };
    default:
      if (pass.valid_from && new Date() < new Date(pass.valid_from)) {
        return { tone: "deny", icon: Clock, title: "Don't allow yet", text: `This pass starts at ${formatDateTime(pass.valid_from)}.` };
      }
      return { tone: "deny", icon: CircleX, title: "Don't allow", text: "This pass isn't valid right now." };
  }
}

const TONE = {
  allow: "bg-emerald-600 text-white",
  deny:  "bg-rose-600 text-white",
};

function DetailRow({ label, children }) {
  if (!children) return null;
  return (
    <div className="grid grid-cols-[7rem_minmax(0,1fr)] gap-3 py-2.5 text-sm first:pt-0 last:pb-0">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-medium break-words text-foreground">{children}</dd>
    </div>
  );
}

function PassResult({ pass, usable, enteredAt, marking, onMarkUsed, onClear }) {
  const v = verdictFor(pass, usable, enteredAt);
  const Icon = v.icon;

  return (
    // overflow-clip, not -hidden: clips the rounded corners without becoming a
    // scroll container, so the action bar below can stick to the viewport.
    <Card className="gap-0 overflow-clip py-0" aria-live="polite">
      <div className={cn("flex items-start gap-3 px-5 py-4", TONE[v.tone])}>
        <Icon className="mt-0.5 size-6 shrink-0" aria-hidden="true" />
        <div className="min-w-0">
          <p className="text-base font-semibold">{v.title}</p>
          <p className="mt-0.5 text-sm text-white/90">{v.text}</p>
        </div>
      </div>

      <div className="px-5 py-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Visitor</p>
            <h2 className="mt-0.5 text-xl font-semibold tracking-tight break-words">{pass.visitor_name}</h2>
          </div>
          <PassStatusBadge status={pass.status} className="mt-1" />
        </div>
        <p className="mt-3 inline-flex rounded-md bg-muted px-2.5 py-1 font-mono text-sm font-semibold tracking-widest text-foreground">
          {pass.pass_code}
        </p>

        <dl className="mt-5 divide-y">
          <DetailRow label="Visiting">{passUnitLabel(pass)}</DetailRow>
          <DetailRow label="Resident">{pass.resident_name}</DetailRow>
          <DetailRow label="Phone">
            {pass.visitor_phone && (
              <a href={`tel:${pass.visitor_phone}`} className="text-brand-navy underline-offset-4 hover:underline">{pass.visitor_phone}</a>
            )}
          </DetailRow>
          <DetailRow label="Purpose">{pass.purpose}</DetailRow>
          <DetailRow label="Vehicle">{pass.vehicle}</DetailRow>
          <DetailRow label="Valid from">{pass.valid_from && formatDateTime(pass.valid_from)}</DetailRow>
          <DetailRow label="Valid until">{pass.valid_until && formatDateTime(pass.valid_until)}</DetailRow>
        </dl>
      </div>

      {/* Sticky: on a phone the details push the action below the fold. */}
      <div className="sticky bottom-0 flex flex-col gap-2 border-t bg-muted px-5 py-4 sm:flex-row">
        {usable && !enteredAt ? (
          <>
            <Button size="lg" className="h-12 flex-1 bg-emerald-600 text-base text-white hover:bg-emerald-700" onClick={onMarkUsed} disabled={marking}>
              {marking ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <DoorOpen aria-hidden="true" />}
              {marking ? "Recording…" : "Allow entry & mark used"}
            </Button>
            <Button size="lg" variant="outline" className="h-12" onClick={onClear} disabled={marking}>
              Cancel
            </Button>
          </>
        ) : (
          <Button size="lg" className="h-12 flex-1 text-base" onClick={onClear}>
            <RotateCcw aria-hidden="true" />
            Check another pass
          </Button>
        )}
      </div>
    </Card>
  );
}

function ResultSkeleton() {
  return (
    <Card className="gap-0 overflow-hidden py-0">
      <Skeleton className="h-[4.5rem] rounded-none" />
      <div className="grid gap-3 px-5 py-5">
        <Skeleton className="h-3 w-16" />
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-6 w-36" />
        {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-4 w-full" />)}
      </div>
    </Card>
  );
}

export function GuardDashboard({ societyName, onLogout }) {
  const [input, setInput]         = React.useState("");
  const [result, setResult]       = React.useState(null);   // { pass, usable }
  const [loading, setLoading]     = React.useState(false);
  const [error, setError]         = React.useState(null);
  const [marking, setMarking]     = React.useState(false);
  const [enteredAt, setEnteredAt] = React.useState(null);
  const inputRef = React.useRef(null);

  const reset = () => {
    setInput(""); setResult(null); setError(null); setEnteredAt(null);
    setTimeout(() => inputRef.current?.focus(), 50);
  };

  const handleVerify = async (e) => {
    e.preventDefault();
    const code = input.trim().toUpperCase();
    if (!code) return;
    setLoading(true); setError(null); setResult(null); setEnteredAt(null);
    try {
      const data = await api.guard.verify(code);
      setResult(data);
    } catch (err) {
      setError(
        err.status === 404
          ? "No pass with that code. Check it with the visitor and try again."
          : "Couldn't check the pass. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  const handleMarkUsed = async () => {
    if (!result?.pass?.id) return;
    setMarking(true); setError(null);
    try {
      await api.guard.usePass(result.pass.id);
      setEnteredAt(new Date());
      setResult((r) => ({ ...r, pass: { ...r.pass, status: "USED" }, usable: false }));
    } catch {
      setError("Couldn't record the entry. The pass may have just been used or expired; check it again.");
    } finally {
      setMarking(false);
    }
  };

  const pass = result?.pass;

  return (
    <div className="flex min-h-svh flex-col bg-background">
      <header className="sticky top-0 z-10 bg-brand-navy text-white shadow-sm">
        <div className="mx-auto flex h-14 w-full max-w-2xl items-center gap-3 px-4">
          <BrandMark markOnly className="size-8" />
          <div className="grid min-w-0 flex-1 leading-tight">
            <span className="text-sm font-semibold">Gate check</span>
            {societyName && <span className="truncate text-xs text-white/70">{societyName}</span>}
          </div>
          <Button variant="ghost" size="sm" className="text-white hover:bg-white/10 hover:text-white" onClick={onLogout}>
            <LogOut aria-hidden="true" />
            Sign out
          </Button>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-4 px-4 py-6 sm:py-10">
        <Card className="gap-0 p-5">
          <form onSubmit={handleVerify}>
            <label htmlFor="pass-code" className="text-sm font-medium text-foreground">Pass code</label>
            <p className="mt-0.5 text-sm text-muted-foreground">It's on the pass link the resident sent their visitor.</p>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <Input
                id="pass-code"
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value.toUpperCase())}
                placeholder="e.g. A1B2C3D4E5F6"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                autoFocus
                className="h-12 flex-1 font-mono text-lg font-semibold tracking-widest placeholder:font-normal placeholder:tracking-normal md:text-lg"
              />
              <Button type="submit" size="lg" className="h-12 px-6 text-base" disabled={loading || !input.trim()}>
                {loading ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <Search aria-hidden="true" />}
                {loading ? "Checking…" : "Check pass"}
              </Button>
            </div>
          </form>
        </Card>

        <ErrorBanner message={error} />

        {loading ? (
          <ResultSkeleton />
        ) : pass ? (
          <PassResult
            pass={pass}
            usable={result.usable}
            enteredAt={enteredAt}
            marking={marking}
            onMarkUsed={handleMarkUsed}
            onClear={reset}
          />
        ) : !error && (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed px-6 py-12 text-center">
            <span className="flex size-11 items-center justify-center rounded-full bg-secondary text-brand-navy">
              <ScanLine className="size-5" aria-hidden="true" />
            </span>
            <p className="max-w-xs text-sm text-muted-foreground">
              Enter a visitor's pass code to see whether to let them in.
            </p>
          </div>
        )}
      </main>
    </div>
  );
}
