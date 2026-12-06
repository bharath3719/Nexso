/**
 * PublicPassPage.jsx
 * ───────────────────
 * The visitor's pass at /pass/:passCode, opened from the link a resident shares.
 * No sign-in. GET /api/passes/:code returns display fields only (no phone or
 * resident), and flips a lapsed ACTIVE pass to EXPIRED before answering.
 */

import * as React from "react";
import { useParams } from "react-router-dom";
import { CalendarClock, Car, ClipboardList, Clock, House, MapPin, SearchX, ShieldCheck } from "lucide-react";
import { cn } from "cn";

import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { BrandMark } from "@/components/blocks/BrandMark";
import { PassStatusBadge, isPassValidNow, passUnitLabel } from "@/components/blocks/PassStatusBadge";
import { api } from "@/services/api";
import { formatDateTime } from "@/utils/formatDate";

/** One line on why a pass that isn't valid now won't get the visitor in. */
function notValidReason(pass) {
  switch (pass.status) {
    case "USED":    return "This pass has already been used.";
    case "EXPIRED": return "This pass has expired. Ask your host for a new one.";
    case "REVOKED": return "Your host cancelled this pass.";
    default:
      if (new Date() < new Date(pass.valid_from)) return `This pass becomes valid at ${formatDateTime(pass.valid_from)}.`;
      return "This pass isn't valid right now.";
  }
}

function Row({ icon: Icon, label, children }) {
  if (!children) return null;
  return (
    <div className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
      <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      <div className="grid min-w-0 gap-0.5">
        <dt className="text-xs text-muted-foreground">{label}</dt>
        <dd className="text-sm font-medium break-words text-foreground">{children}</dd>
      </div>
    </div>
  );
}

function PassCard({ pass }) {
  const valid = isPassValidNow(pass);

  return (
    <Card className="gap-0 overflow-hidden py-0">
      <div className={cn("relative overflow-hidden px-6 py-6", valid ? "bg-brand-navy text-white" : "bg-muted text-foreground")}>
        {valid && <div aria-hidden="true" className="pointer-events-none absolute -top-20 -right-16 size-56 rounded-full bg-brand-yellow/25 blur-3xl" />}
        <div className="relative flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className={cn("text-xs font-medium tracking-wide uppercase", valid ? "text-brand-yellow" : "text-muted-foreground")}>Visitor pass</p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight break-words">{pass.visitor_name}</h1>
            {pass.society_name && <p className={cn("mt-1 text-sm", valid ? "text-white/80" : "text-muted-foreground")}>{pass.society_name}</p>}
          </div>
          {valid ? (
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-xs font-medium text-white ring-1 ring-white/20 ring-inset">
              <ShieldCheck className="size-3.5" aria-hidden="true" />
              Valid now
            </span>
          ) : (
            <PassStatusBadge status={pass.status} className="mt-1" />
          )}
        </div>
      </div>

      {!valid && (
        <p role="status" className="flex items-start gap-2 border-b bg-amber-50 px-6 py-3 text-sm text-amber-900">
          <Clock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {notValidReason(pass)}
        </p>
      )}

      <div className="border-b border-dashed px-6 py-5 text-center">
        <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Pass code</p>
        <p className="mt-1.5 font-mono text-2xl font-bold tracking-[0.2em] break-all text-foreground">{pass.pass_code}</p>
      </div>

      <dl className="divide-y px-6 py-5">
        <Row icon={House} label="Visiting">{passUnitLabel(pass)}</Row>
        <Row icon={MapPin} label="Address">{pass.society_address}</Row>
        <Row icon={CalendarClock} label="Valid">
          {formatDateTime(pass.valid_from)} – {formatDateTime(pass.valid_until)}
        </Row>
        <Row icon={ClipboardList} label="Purpose">{pass.purpose}</Row>
        <Row icon={Car} label="Vehicle">{pass.vehicle}</Row>
      </dl>

      {pass.status === "ACTIVE" && (
        <p className="border-t bg-muted/40 px-6 py-4 text-center text-sm text-muted-foreground">
          Show this pass to the security guard at the gate.
        </p>
      )}
    </Card>
  );
}

function PassSkeleton() {
  return (
    <Card className="gap-0 overflow-hidden py-0" aria-busy="true" aria-label="Loading pass">
      <div className="grid gap-2 bg-muted px-6 py-6">
        <Skeleton className="h-3 w-24 bg-foreground/10" />
        <Skeleton className="h-7 w-48 bg-foreground/10" />
        <Skeleton className="h-4 w-32 bg-foreground/10" />
      </div>
      <div className="grid justify-items-center gap-2 border-b border-dashed px-6 py-5">
        <Skeleton className="h-3 w-20" />
        <Skeleton className="h-8 w-56" />
      </div>
      <div className="grid gap-4 px-6 py-5">
        {Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-9 w-full" />)}
      </div>
    </Card>
  );
}

export function PublicPassPage() {
  const { passCode } = useParams();
  const [pass, setPass]       = React.useState(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError]     = React.useState(null);

  React.useEffect(() => {
    if (!passCode) return;
    api.passes.get(passCode)
      .then((data) => setPass(data.pass))
      .catch((err) => setError(err.status === 404 ? "not_found" : "failed"))
      .finally(() => setLoading(false));
  }, [passCode]);

  return (
    <div className="flex min-h-svh flex-col items-center bg-background px-4 py-8 sm:py-12">
      <BrandMark className="h-8" />

      <main className="mt-8 w-full max-w-md">
        {loading ? (
          <PassSkeleton />
        ) : pass ? (
          <PassCard pass={pass} />
        ) : (
          <Card className="items-center gap-3 px-6 py-12 text-center">
            <span className="flex size-11 items-center justify-center rounded-full bg-rose-50 text-rose-600">
              <SearchX className="size-5" aria-hidden="true" />
            </span>
            <h1 className="text-lg font-semibold">{error === "not_found" ? "Pass not found" : "Couldn't load this pass"}</h1>
            <p className="max-w-xs text-sm text-muted-foreground">
              {error === "not_found"
                ? "Check the link with the person who sent it to you."
                : "Check your connection and reload the page."}
            </p>
          </Card>
        )}
      </main>
    </div>
  );
}
