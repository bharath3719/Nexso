/**
 * Combobox.jsx: a searchable dropdown, for lists too long to scroll
 * (units in a society, residents).
 *
 *   <Combobox value={unitId} onValueChange={setUnitId}
 *     groups={[{ label: "Tower A", options: [{ value: 12, label: "101", display: "Tower A · 101" }] }]} />
 *
 * `display` (optional) is what the closed trigger shows; it defaults to `label`.
 * `description` (optional) is a muted second line in the list, and is searched too.
 * Values may be numbers; they come back exactly as given.
 */

import * as React from "react";
import { Check, ChevronsUpDown } from "lucide-react";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import {
  Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

export function Combobox({
  id,
  value,
  onValueChange,
  groups,
  placeholder = "Select…",
  searchPlaceholder = "Search…",
  emptyText = "No matches.",
  disabled,
  className,
  "aria-invalid": ariaInvalid,
}) {
  const [open, setOpen] = React.useState(false);

  const selected = React.useMemo(() => {
    for (const g of groups) {
      const hit = g.options.find((o) => o.value === value);
      if (hit) return hit;
    }
    return null;
  }, [groups, value]);

  return (
    // `modal` gives the popover its own scroll lock. Without it, a Dialog's lock
    // swallows mouse-wheel scrolling in the list when the combobox is in a form dialog.
    <Popover open={open} onOpenChange={setOpen} modal>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-invalid={ariaInvalid}
          disabled={disabled}
          data-empty={!selected}
          className={cn("w-full justify-between px-3 font-normal data-[empty=true]:text-muted-foreground", className)}
        >
          <span className="truncate">{selected ? (selected.display ?? selected.label) : placeholder}</span>
          <ChevronsUpDown className="opacity-50" aria-hidden="true" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-(--radix-popover-trigger-width) min-w-56 p-0" align="start">
        <Command>
          <CommandInput placeholder={searchPlaceholder} />
          <CommandList>
            <CommandEmpty>{emptyText}</CommandEmpty>
            {groups.map((g) => (
              <CommandGroup key={g.label ?? "_"} heading={g.label}>
                {g.options.map((o) => (
                  <CommandItem
                    key={String(o.value)}
                    // cmdk matches on `value`; include the group so "B 201" finds Tower B's 201
                    value={`${g.label ?? ""} ${o.display ?? o.label} ${o.description ?? ""} ${o.value}`}
                    onSelect={() => { onValueChange(o.value); setOpen(false); }}
                  >
                    <Check className={cn("text-brand-navy", o.value === value ? "opacity-100" : "opacity-0")} aria-hidden="true" />
                    {o.description ? (
                      <span className="grid min-w-0">
                        <span className="truncate">{o.label}</span>
                        <span className="truncate text-xs text-muted-foreground">{o.description}</span>
                      </span>
                    ) : o.label}
                  </CommandItem>
                ))}
              </CommandGroup>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
