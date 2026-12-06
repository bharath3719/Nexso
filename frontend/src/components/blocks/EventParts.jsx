/**
 * EventParts.jsx: pieces of an event card shared by the secretary's Events page
 * and the resident portal: the calendar date tile and the when / where line.
 */

import * as React from "react";
import { Clock, MapPin } from "lucide-react";
import { cn } from "cn";

export const isPastEvent = (iso) => new Date(iso) < new Date();

/** Calendar-style "DEC / 14" tile. Muted for past events. */
export function EventDateTile({ iso, muted }) {
  const d = new Date(iso);
  return (
    <div
      className={cn(
        "flex w-14 shrink-0 flex-col items-center rounded-lg py-2 leading-none",
        muted ? "bg-muted text-muted-foreground" : "bg-brand-navy text-white",
      )}
      aria-hidden="true"
    >
      <span className={cn("text-[11px] font-semibold uppercase tracking-wide", !muted && "text-brand-yellow")}>
        {d.toLocaleDateString("en-IN", { month: "short" })}
      </span>
      <span className="mt-1 text-xl font-bold tabular-nums">{d.getDate()}</span>
    </div>
  );
}

/** "Sat, 14 Dec 2026 · 6:00 pm   📍 Clubhouse" */
export function EventWhenWhere({ iso, location, className }) {
  const when = new Date(iso);
  return (
    <div className={cn("flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground", className)}>
      <span className="inline-flex items-center gap-1.5">
        <Clock className="size-3.5" aria-hidden="true" />
        {when.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" })}
        {" · "}
        {when.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true })}
      </span>
      {location && (
        <span className="inline-flex min-w-0 items-center gap-1.5">
          <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">{location}</span>
        </span>
      )}
    </div>
  );
}
