import * as React from "react";
import { cn } from "cn";
import { Skeleton } from "@/components/ui/skeleton";

const TONES = {
  navy:    "bg-brand-navy/8 text-brand-navy",
  sky:     "bg-sky-100 text-sky-700",
  amber:   "bg-amber-100 text-amber-700",
  emerald: "bg-emerald-100 text-emerald-700",
  rose:    "bg-rose-100 text-rose-700",
  violet:  "bg-violet-100 text-violet-700",
  slate:   "bg-slate-100 text-slate-600",
};

/**
 * StatCard — one KPI tile. Renders as a button when `onClick` is given so the
 * whole tile is keyboard-reachable.
 */
export function StatCard({ icon: Icon, label, value, hint, tone = "navy", loading = false, onClick, className }) {
  const Comp = onClick ? "button" : "div";

  return (
    <Comp
      type={onClick ? "button" : undefined}
      onClick={onClick}
      className={cn(
        "group flex flex-col gap-3 rounded-xl border bg-card p-4 text-left shadow-xs transition-all duration-200 sm:gap-4 sm:p-5",
        onClick &&
          "cursor-pointer hover:-translate-y-0.5 hover:border-brand-sky/50 hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <span className="text-sm font-medium text-muted-foreground">{label}</span>
        {Icon && (
          <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg", TONES[tone] || TONES.navy)}>
            <Icon className="size-[18px]" aria-hidden="true" />
          </span>
        )}
      </div>

      <div>
        {loading ? (
          <>
            <Skeleton className="h-8 w-16" />
            <Skeleton className="mt-2 h-3 w-28" />
          </>
        ) : (
          <>
            <div className="text-2xl font-semibold tracking-tight text-foreground tabular-nums sm:text-3xl">
              {value ?? "—"}
            </div>
            {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
          </>
        )}
      </div>
    </Comp>
  );
}
