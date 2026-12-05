/**
 * ResidentFormDialog.jsx: add a resident to one unit, or edit one, on the
 * society detail page. Saves straight to the API:
 *   add   POST  /api/onboarding/societies/:id/units/:unitId/residents
 *   edit  PATCH /api/onboarding/societies/:id/residents/:residentId
 * The maintenance amount and due day belong to the unit, so editing them for
 * one resident changes them for the unit.
 */

import * as React from "react";
import { LoaderCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Field, FormError } from "@/components/blocks/Field";
import { SimpleSelect } from "@/components/blocks/SimpleSelect";
import { SwitchRow } from "@/components/blocks/SwitchRow";
import { MAINTENANCE_DUE_DAY_OPTIONS } from "@/constants";
import { getErrMsg } from "@/components/shared/ErrorBanner";
import { api } from "@/services/api";
import { ResidentFields, residentFormFrom, validateResident } from "./ResidentFields.jsx";

const DUE_DAY_OPTIONS = MAINTENANCE_DUE_DAY_OPTIONS.map((o) => ({ value: String(o.key), label: o.text }));

function formFrom(r) {
  return {
    ...residentFormFrom(r),
    maintenance_enabled: !!r?.maintenance_enabled,
    maintenance_amount:  r?.maintenance_amount ?? "",
    maintenance_due_day: r?.maintenance_due_day != null ? String(r.maintenance_due_day) : "",
  };
}

/**
 * @param {{ id: number, unit_number: string }} unit
 * @param {string} place       e.g. "Tower A · Floor 2", for the description
 * @param {object|null} resident  null = add
 * @param {string[]} takenTypes   types the unit already has (excluding this resident)
 */
export function ResidentFormDialog({ open, onOpenChange, societyId, unit, place, resident = null, takenTypes = [], onSaved }) {
  const isEdit = !!resident;
  const [form, setForm] = React.useState(() => formFrom(resident));
  const [errors, setErrors] = React.useState({});
  const [formError, setFormError] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    const f = formFrom(resident);
    // A new resident takes whichever slot the unit still has free.
    if (!resident && takenTypes.includes("OWNER") && !takenTypes.includes("TENANT")) f.resident_type = "TENANT";
    setForm(f);
    setErrors({});
    setFormError("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, resident]);

  const set = (k, v) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((e) => ({ ...e, [k]: undefined }));
    setFormError("");
  };

  const submit = async (e) => {
    e.preventDefault();
    const errs = validateResident(form);
    if (form.maintenance_enabled) {
      if (!(Number(form.maintenance_amount) > 0)) errs.maintenance_amount = "Enter the monthly amount.";
      if (!form.maintenance_due_day) errs.maintenance_due_day = "Pick a due day.";
    }
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setSaving(true);
    try {
      const data = isEdit
        ? await api.onboarding.updateResident(societyId, resident.id, form)
        : await api.onboarding.addUnitResident(societyId, unit.id, form);
      onSaved?.(data.resident);
      onOpenChange(false);
    } catch (err) {
      setFormError(getErrMsg(err, "Couldn't save the resident."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!saving) onOpenChange(o); }}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] grid-rows-[auto_minmax(0,1fr)_auto] gap-0 p-0 sm:max-w-2xl">
        <DialogHeader className="border-b p-6 pr-12">
          <DialogTitle>{isEdit ? `Edit ${resident.name}` : `Add a resident to unit ${unit?.unit_number ?? ""}`}</DialogTitle>
          <DialogDescription>{[place, isEdit && unit ? `Unit ${unit.unit_number}` : null].filter(Boolean).join(" · ")}</DialogDescription>
        </DialogHeader>

        <form id="resident-dialog-form" onSubmit={submit} noValidate className="grid content-start gap-6 overflow-y-auto p-6">
          <ResidentFields form={form} set={set} errors={errors} takenTypes={takenTypes} idPrefix="sdr" />

          <div className="rounded-lg border">
            <SwitchRow
              id="sdr-maint"
              label="Collect monthly maintenance"
              description="Set for the unit: the amount and due day apply to everyone living in it."
              checked={form.maintenance_enabled}
              onCheckedChange={(v) => set("maintenance_enabled", v)}
            />
            {form.maintenance_enabled && (
              <div className="grid gap-4 border-t p-4 sm:grid-cols-2">
                <Field label="Monthly amount" htmlFor="sdr-amount" required error={errors.maintenance_amount}>
                  <div className="relative">
                    <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground">₹</span>
                    <Input
                      id="sdr-amount"
                      type="number"
                      min={1}
                      inputMode="numeric"
                      className="pl-7"
                      value={form.maintenance_amount}
                      onChange={(e) => set("maintenance_amount", e.target.value)}
                      placeholder="2500"
                      aria-invalid={!!errors.maintenance_amount}
                    />
                  </div>
                </Field>
                <Field label="Due day" htmlFor="sdr-dueday" required error={errors.maintenance_due_day}>
                  <SimpleSelect
                    id="sdr-dueday"
                    value={form.maintenance_due_day}
                    onValueChange={(v) => set("maintenance_due_day", v)}
                    options={DUE_DAY_OPTIONS}
                    placeholder="Select day…"
                    aria-invalid={!!errors.maintenance_due_day}
                  />
                </Field>
              </div>
            )}
          </div>

          <FormError message={formError} />
        </form>

        <DialogFooter className="border-t px-6 py-4">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>Cancel</Button>
          <Button type="submit" form="resident-dialog-form" disabled={saving}>
            {saving && <LoaderCircle className="animate-spin" aria-hidden="true" />}
            {saving ? "Saving…" : isEdit ? "Save changes" : "Add resident"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
