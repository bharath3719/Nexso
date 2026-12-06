/**
 * SimpleSelect.jsx: a styled replacement for a plain <select>.
 *
 *   <SimpleSelect value={tower} onValueChange={setTower}
 *     options={[{ value: "", label: "All towers" }, …]} />
 *
 * Radix Select does not allow "" as an item value, but the legacy filters use
 * "" for "all", so it is mapped to a sentinel internally. Callers keep passing
 * and receiving "".
 */

import * as React from "react";
import { cn } from "cn";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const EMPTY = "__nx_empty__";
const toInner = (v) => (v === "" || v == null ? EMPTY : String(v));
const toOuter = (v) => (v === EMPTY ? "" : v);

/**
 * @param {object} props
 * @param {string} props.value
 * @param {(v: string) => void} props.onValueChange
 * @param {{ value: string|number, label: React.ReactNode, disabled?: boolean }[]} props.options
 * @param {React.ReactNode} [props.icon]  leading icon inside the trigger
 */
export function SimpleSelect({
  id,
  value,
  onValueChange,
  options,
  placeholder = "Select…",
  icon,
  size,
  disabled,
  className,
  contentClassName,
  "aria-label": ariaLabel,
  "aria-invalid": ariaInvalid,
}) {
  const hasValue = options.some((o) => toInner(o.value) === toInner(value));
  return (
    <Select
      value={hasValue ? toInner(value) : undefined}
      onValueChange={(v) => onValueChange(toOuter(v))}
      disabled={disabled}
    >
      <SelectTrigger
        id={id}
        size={size}
        aria-label={ariaLabel}
        aria-invalid={ariaInvalid}
        className={cn("w-full", className)}
      >
        {icon}
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent className={cn("max-h-80", contentClassName)}>
        {options.map((o) => (
          <SelectItem key={toInner(o.value)} value={toInner(o.value)} disabled={o.disabled}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
