/**
 * SwitchRow.jsx: a yes/no setting as a labelled row with a description and a
 * Switch. Stack several inside `divide-y rounded-lg border`.
 *
 *   <div className="divide-y rounded-lg border">
 *     <SwitchRow id="v-active" label="Active" description="…" checked={a} onCheckedChange={setA} />
 *   </div>
 */

import * as React from "react";

import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

export function SwitchRow({ id, label, description, checked, onCheckedChange, disabled }) {
  return (
    <div className="flex items-start justify-between gap-4 px-4 py-3">
      <div className="grid gap-1">
        <Label htmlFor={id} className="text-sm font-medium">{label}</Label>
        {description && <p className="text-xs text-muted-foreground">{description}</p>}
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onCheckedChange} disabled={disabled} className="mt-0.5" />
    </div>
  );
}
