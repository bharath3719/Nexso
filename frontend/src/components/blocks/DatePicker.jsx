/**
 * DatePicker.jsx
 * ──────────────
 * Replacements for the browser's native <input type="date"> and
 * <input type="datetime-local">, which render the OS picker and look different
 * in every browser.
 *
 * Values stay in the exact string formats the native inputs produced, so the
 * API payloads do not change:
 *   DatePicker      "YYYY-MM-DD"
 *   DateTimePicker  "YYYY-MM-DDTHH:mm"   (local time, no zone)
 *   TimeSelect      "HH:mm"
 */

import * as React from "react";
import { CalendarDays, Clock } from "lucide-react";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const pad = (n) => String(n).padStart(2, "0");

/** Date → "YYYY-MM-DD" in local time. */
export function toDateString(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** "YYYY-MM-DD…" → Date at local midnight, or undefined. */
export function parseDateString(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || "");
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : undefined;
}

function startOfDay(d) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function formatLong(d) {
  return d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
}

function formatTime(hhmm) {
  const [h, m] = hhmm.split(":").map(Number);
  return new Date(2000, 0, 1, h, m).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true });
}

// ── DatePicker ──────────────────────────────────────────────────────────────

/**
 * @param {object}  props
 * @param {string}  props.value      "YYYY-MM-DD" or ""
 * @param {(v: string) => void} props.onChange
 * @param {string}  [props.min]      earliest selectable day, "YYYY-MM-DD"
 * @param {string}  [props.max]      latest selectable day, "YYYY-MM-DD"
 */
export function DatePicker({
  id,
  value,
  onChange,
  min,
  max,
  placeholder = "Pick a date",
  disabled,
  className,
  "aria-invalid": ariaInvalid,
  "aria-label": ariaLabel,
}) {
  const [open, setOpen] = React.useState(false);
  const selected = parseDateString(value);
  const minDate = parseDateString(min);
  const maxDate = parseDateString(max);

  const disabledDays = [];
  if (minDate) disabledDays.push({ before: minDate });
  if (maxDate) disabledDays.push({ after: maxDate });

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          disabled={disabled}
          aria-invalid={ariaInvalid}
          aria-label={ariaLabel}
          data-empty={!selected}
          className={cn(
            "w-full justify-start gap-2 px-3 font-normal data-[empty=true]:text-muted-foreground",
            className,
          )}
        >
          <CalendarDays className="text-muted-foreground" aria-hidden="true" />
          <span className="truncate">{selected ? formatLong(selected) : placeholder}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          selected={selected}
          defaultMonth={selected || minDate}
          disabled={disabledDays}
          startMonth={minDate}
          endMonth={maxDate}
          onSelect={(d) => {
            if (d) onChange(toDateString(d));
            setOpen(false);
          }}
          autoFocus
        />
      </PopoverContent>
    </Popover>
  );
}

// ── TimeSelect ──────────────────────────────────────────────────────────────

function timeSlots(step) {
  const out = [];
  for (let m = 0; m < 24 * 60; m += step) out.push(`${pad(Math.floor(m / 60))}:${pad(m % 60)}`);
  return out;
}

/** A time-of-day dropdown in `step`-minute slots, e.g. "6:30 pm". */
export function TimeSelect({
  id, value, onChange, step = 15, disabled, placeholder = "Time", className,
  scrollTo = "09:00", "aria-label": ariaLabel,
}) {
  // With nothing selected, Radix focuses (and scrolls to) the first slot,
  // 12:00 am, and does it again once the popper is positioned. For a moment
  // after opening, send that focus to a sensible hour instead, so evening
  // slots are a short scroll away and arrow keys start from there.
  const redirectUntil = React.useRef(0);
  const handleOpenChange = (open) => {
    redirectUntil.current = open && !value ? Date.now() + 400 : 0;
  };
  const handleFocusCapture = (e) => {
    if (Date.now() > redirectUntil.current) return;
    if (e.target.getAttribute("data-nx-time") !== "00:00" || scrollTo === "00:00") return;
    e.currentTarget.querySelector(`[data-nx-time="${scrollTo}"]`)?.focus();
  };

  const slots = React.useMemo(() => {
    const s = timeSlots(step);
    // Keep an off-grid value (e.g. 18:10 from an older record) selectable.
    if (value && !s.includes(value)) {
      s.push(value);
      s.sort();
    }
    return s;
  }, [step, value]);

  return (
    <Select value={value || undefined} onValueChange={onChange} onOpenChange={handleOpenChange} disabled={disabled}>
      <SelectTrigger id={id} aria-label={ariaLabel || "Time"} className={cn("w-full bg-card", className)}>
        <Clock className="text-muted-foreground" aria-hidden="true" />
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      {/* popper keeps the 96-slot list a compact dropdown instead of a full-height column */}
      <SelectContent position="popper" className="max-h-72" onFocusCapture={handleFocusCapture}>
        {slots.map((t) => (
          <SelectItem key={t} value={t} data-nx-time={t}>{formatTime(t)}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

// ── DateTimePicker ──────────────────────────────────────────────────────────

/**
 * Date popover + time dropdown, side by side.
 * @param {string} props.value        "YYYY-MM-DDTHH:mm" or ""
 * @param {string} [props.min]        earliest selectable moment, same format;
 *                                    only whole days before it are disabled
 * @param {string} [props.defaultTime] time filled in when a date is picked first
 */
export function DateTimePicker({
  id,
  value,
  onChange,
  min,
  defaultTime = "09:00",
  step = 15,
  disabled,
  className,
  "aria-invalid": ariaInvalid,
}) {
  const [date = "", time = ""] = (value || "").split("T");

  return (
    <div className={cn("grid grid-cols-[minmax(0,1fr)_8.5rem] gap-2", className)}>
      <DatePicker
        id={id}
        value={date}
        min={min ? min.slice(0, 10) : undefined}
        onChange={(d) => onChange(`${d}T${time || defaultTime}`)}
        disabled={disabled}
        aria-invalid={ariaInvalid}
      />
      <TimeSelect
        value={time.slice(0, 5)}
        step={step}
        scrollTo={defaultTime}
        onChange={(t) => onChange(`${date || toDateString(startOfDay(new Date()))}T${t}`)}
        disabled={disabled}
        aria-label="Time"
      />
    </div>
  );
}

/** Now as "YYYY-MM-DDTHH:mm" in local time (what datetime-local's `min` expects). */
export function nowLocalDateTime() {
  const d = new Date();
  return `${toDateString(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
