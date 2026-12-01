/**
 * AnnouncementCard.jsx: one notice-board post.
 *
 * Shared by the secretary's Announcements page, which passes a delete button as
 * `action`, and the resident portal, which shows it read-only.
 */

import * as React from "react";
import { CalendarDays, FileText, Megaphone, Pin, Siren, Wrench } from "lucide-react";
import { cn } from "cn";

import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDateShort } from "@/utils/formatDate";

export const ANNOUNCEMENT_CATEGORIES = {
  GENERAL:     { label: "General",     icon: Megaphone,    tile: "bg-sky-50 text-sky-700" },
  MAINTENANCE: { label: "Maintenance", icon: Wrench,       tile: "bg-amber-50 text-amber-700" },
  NOTICE:      { label: "Notice",      icon: FileText,     tile: "bg-violet-50 text-violet-700" },
  EVENT:       { label: "Event",       icon: CalendarDays, tile: "bg-emerald-50 text-emerald-700" },
  EMERGENCY:   { label: "Emergency",   icon: Siren,        tile: "bg-rose-50 text-rose-700" },
};

export function UrgentTag() {
  return (
    <span className="rounded-full bg-rose-50 px-2 py-0.5 text-xs font-medium text-rose-700 ring-1 ring-rose-600/20 ring-inset">
      Urgent
    </span>
  );
}

export function PinnedTag() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-brand-navy/5 px-2 py-0.5 text-xs font-medium text-brand-navy">
      <Pin className="size-3" aria-hidden="true" />
      Pinned
    </span>
  );
}

/**
 * @param {object} props
 * @param {object} props.ann        { title, body, category, priority, pinned, created_at }
 * @param {React.ReactNode} [props.action]  sits at the right of the title row
 * @param {boolean} [props.clamp]   cut the body to three lines (dashboard previews)
 */
export function AnnouncementCard({ ann, action, clamp = false, className }) {
  const cat = ANNOUNCEMENT_CATEGORIES[ann.category] || ANNOUNCEMENT_CATEGORIES.GENERAL;
  const Icon = cat.icon;
  const urgent = ann.priority === "URGENT";

  return (
    <Card className={cn("gap-0 p-4 sm:p-5", urgent && "border-rose-200", className)}>
      <div className="flex gap-4">
        <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-lg", cat.tile)} aria-hidden="true">
          <Icon className="size-5" />
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base leading-snug font-semibold text-foreground">{ann.title}</h3>
                {urgent && <UrgentTag />}
                {ann.pinned && <PinnedTag />}
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {cat.label} · {formatDateShort(ann.created_at)}
              </p>
            </div>
            {action}
          </div>

          <p
            className={cn(
              "mt-2 text-sm leading-relaxed whitespace-pre-line text-foreground/80",
              clamp && "line-clamp-3",
            )}
          >
            {ann.body}
          </p>
        </div>
      </div>
    </Card>
  );
}

export function AnnouncementListSkeleton({ count = 4 }) {
  return (
    <div className="flex flex-col gap-3">
      {Array.from({ length: count }, (_, i) => (
        <Card key={i} className="flex-row gap-4 p-5">
          <Skeleton className="size-10 rounded-lg" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-56 max-w-full" />
            <Skeleton className="h-3 w-32" />
            <Skeleton className="h-3 w-full" />
          </div>
        </Card>
      ))}
    </div>
  );
}
