/**
 * societyParts.jsx: small pieces shared by the onboarding list, the wizard and
 * the society detail page.
 *
 * Onboarding is three steps (backend societies.onboarding_step):
 *   1 basic info saved → 2 unit structure saved → 3 residents imported (done)
 */

import * as React from "react";
import { Building, Building2, House, Store } from "lucide-react";
import { cn } from "cn";

import { SOCIETY_TYPE_LABELS } from "@/constants";

export const SOCIETY_TYPE = {
  APARTMENT:       { label: SOCIETY_TYPE_LABELS.APARTMENT,       icon: Building2, pill: "bg-sky-50 text-sky-800 ring-sky-600/20" },
  GATED_COMMUNITY: { label: SOCIETY_TYPE_LABELS.GATED_COMMUNITY, icon: House,     pill: "bg-emerald-50 text-emerald-800 ring-emerald-600/20" },
  COMMERCIAL:      { label: SOCIETY_TYPE_LABELS.COMMERCIAL,      icon: Store,     pill: "bg-amber-50 text-amber-800 ring-amber-600/20" },
  MIXED_USE:       { label: SOCIETY_TYPE_LABELS.MIXED_USE,       icon: Building,  pill: "bg-violet-50 text-violet-800 ring-violet-600/20" },
};

/** The type options for a select, in display order. */
export const SOCIETY_TYPE_OPTIONS = Object.entries(SOCIETY_TYPE).map(([value, t]) => ({ value, label: t.label }));

export function SocietyTypeBadge({ type, className }) {
  const t = SOCIETY_TYPE[type] || SOCIETY_TYPE.APARTMENT;
  const Icon = t.icon;
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset", t.pill, className)}>
      <Icon className="size-3" aria-hidden="true" />
      {SOCIETY_TYPE[type] ? t.label : String(type || "Apartment").replace(/_/g, " ")}
    </span>
  );
}

/**
 * Tower accent pairs [start, end], cycled by tower index. The 3D model tints
 * its faces from them (as --acc / --acc2) and the list view's tower cards use
 * the first colour. Index-derived, so they stay runtime values.
 */
export const TOWER_ACCENTS = [
  ["#3b82f6", "#6366f1"],
  ["#10b981", "#06b6d4"],
  ["#f59e0b", "#ef4444"],
  ["#8b5cf6", "#ec4899"],
  ["#06b6d4", "#3b82f6"],
  ["#ef4444", "#f97316"],
];

export const ONBOARDING_STEPS = ["Building details", "Unit structure", "Residents"];

export function onboardingStatus(step = 1) {
  if (step >= 3) return { label: "Onboarded",       pill: "bg-emerald-50 text-emerald-800 ring-emerald-600/20", dot: "bg-emerald-500", done: true };
  if (step === 2) return { label: "Structure ready", pill: "bg-sky-50 text-sky-800 ring-sky-600/20",             dot: "bg-sky-500",     done: false };
  return               { label: "Basic info only",  pill: "bg-amber-50 text-amber-800 ring-amber-600/20",       dot: "bg-amber-500",   done: false };
}

export function OnboardingStatusBadge({ step, className }) {
  const s = onboardingStatus(step);
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset", s.pill, className)}>
      <span className={cn("size-1.5 rounded-full", s.dot)} aria-hidden="true" />
      {s.label}
    </span>
  );
}

/** Three segments, filled up to the saved step, with what comes next. */
export function StepProgress({ step = 1, className }) {
  const done = Math.min(3, Math.max(1, step));
  const next = done < 3 ? ONBOARDING_STEPS[done] : null;
  return (
    <div className={cn("grid gap-1.5", className)}>
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-foreground/80">
          {done >= 3 ? "Setup complete" : `Step ${done} of 3 saved`}
        </span>
        {next && <span className="text-muted-foreground">Next: {next.toLowerCase()}</span>}
      </div>
      <div className="flex gap-1" role="img" aria-label={`${done} of 3 onboarding steps saved`}>
        {ONBOARDING_STEPS.map((label, i) => (
          <span
            key={label}
            className={cn("h-1.5 flex-1 rounded-full", i < done ? (done >= 3 ? "bg-emerald-500" : "bg-brand-navy") : "bg-muted")}
          />
        ))}
      </div>
    </div>
  );
}
