/**
 * MonthPicker.jsx: replaces the browser's <input type="month">.
 * Value is "YYYY-MM", the same string the native input produced.
 */

import * as React from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

const MONTHS = Array.from({ length: 12 }, (_, i) =>
  new Date(2000, i, 1).toLocaleDateString("en-IN", { month: "short" }));

const pad = (n) => String(n).padStart(2, "0");

function parse(value) {
  const m = /^(\d{4})-(\d{2})$/.exec(value || "");
  return m ? { y: Number(m[1]), m: Number(m[2]) - 1 } : null;
}

export function MonthPicker({ id, value, onChange, disabled, className, "aria-label": ariaLabel = "Month" }) {
  const [open, setOpen] = React.useState(false);
  const selected = parse(value);
  const now = new Date();
  const [year, setYear] = React.useState(selected?.y ?? now.getFullYear());

  React.useEffect(() => {
    if (open) setYear(selected?.y ?? now.getFullYear());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const label = selected
    ? new Date(selected.y, selected.m, 1).toLocaleDateString("en-IN", { month: "long", year: "numeric" })
    : "Pick a month";

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          disabled={disabled}
          aria-label={`${ariaLabel}: ${label}`}
          className={cn("justify-start gap-2 px-3 font-normal", className)}
        >
          <CalendarDays className="text-muted-foreground" aria-hidden="true" />
          {label}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-3" align="start">
        <div className="mb-2 flex items-center justify-between">
          <Button variant="ghost" size="icon-sm" onClick={() => setYear((y) => y - 1)} aria-label="Previous year">
            <ChevronLeft />
          </Button>
          <span className="text-sm font-medium tabular-nums">{year}</span>
          <Button variant="ghost" size="icon-sm" onClick={() => setYear((y) => y + 1)} aria-label="Next year">
            <ChevronRight />
          </Button>
        </div>
        <div className="grid grid-cols-3 gap-1">
          {MONTHS.map((name, i) => {
            const isSelected = selected && selected.y === year && selected.m === i;
            const isCurrent = now.getFullYear() === year && now.getMonth() === i;
            return (
              <Button
                key={name}
                variant="ghost"
                size="sm"
                aria-pressed={!!isSelected}
                className={cn(
                  "font-normal",
                  isCurrent && !isSelected && "bg-accent text-accent-foreground",
                  isSelected && "bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground",
                )}
                onClick={() => { onChange(`${year}-${pad(i + 1)}`); setOpen(false); }}
              >
                {name}
              </Button>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}
