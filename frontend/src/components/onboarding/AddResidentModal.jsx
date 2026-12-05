/**
 * AddResidentModal.jsx: add or edit one resident in the onboarding wizard's
 * Residents step. Nothing is saved to the API here; the wizard imports the
 * whole list when it finishes.
 *
 *   Add mode   pick tower → floor → unit, then fill in details → onAdd(resident)
 *   Edit mode  pass editResident; the unit is fixed → onSave(updated)
 *
 * A unit holds at most one Owner and one Tenant. Mounted only while open.
 */

import * as React from "react";
import { Check } from "lucide-react";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { FormError } from "@/components/blocks/Field";
import { ResidentFields, residentFormFrom, validateResident } from "./ResidentFields.jsx";

function Chip({ selected, disabled, partial, title, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      aria-pressed={selected}
      className={cn(
        "inline-flex h-8 items-center gap-1 rounded-lg border px-3 text-sm font-medium tabular-nums transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
        selected && "border-brand-navy bg-brand-navy text-white",
        !selected && !disabled && "bg-card text-foreground/80 hover:border-brand-sky/60 hover:bg-accent",
        !selected && partial && "border-amber-300 bg-amber-50 text-amber-900",
        disabled && "cursor-not-allowed border-dashed bg-muted text-muted-foreground line-through",
      )}
    >
      {children}
    </button>
  );
}

function PickerRow({ label, children }) {
  return (
    <div className="grid gap-2">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </div>
  );
}

export function AddResidentModal({
  towers,
  residents,
  onAdd,
  onSave,
  onClose,
  initialTowerIdx = 0,
  initialFloorIdx = null,
  initialUnit     = "",
  editResident    = null,
}) {
  const editMode = !!editResident;

  const [towerIdx, setTowerIdx] = React.useState(initialTowerIdx);
  const [floorIdx, setFloorIdx] = React.useState(initialFloorIdx);
  const [unit,     setUnit]     = React.useState(initialUnit);
  const [form,     setForm]     = React.useState(() => residentFormFrom(editResident));
  const [errors,   setErrors]   = React.useState({});
  const [formError, setFormError] = React.useState("");

  const tower  = towers[towerIdx] || null;
  const floors = tower?.floors || [];
  const floor  = floorIdx !== null ? floors[floorIdx] : null;
  const units  = floor?.units || [];

  // Occupied slots, so a unit can take one OWNER and one TENANT. In edit mode
  // the resident's own slot doesn't count against them.
  const taken = React.useMemo(() => new Set(
    residents
      .filter((r) => !editMode || r.id !== editResident.id)
      .map((r) => `${r.tower_idx}:${r.unit_number}:${r.resident_type}`),
  ), [residents, editMode, editResident]);

  const slotTaken = (tIdx, u, type) => taken.has(`${tIdx}:${u}:${type}`);
  const isFull    = (tIdx, u) => slotTaken(tIdx, u, "OWNER") && slotTaken(tIdx, u, "TENANT");
  const isPartial = (tIdx, u) => !isFull(tIdx, u) && (slotTaken(tIdx, u, "OWNER") || slotTaken(tIdx, u, "TENANT"));

  const unitTower = editMode ? editResident.tower_idx : towerIdx;
  const unitNum   = editMode ? editResident.unit_number : unit;
  const takenTypes = unitNum ? ["OWNER", "TENANT"].filter((t) => slotTaken(unitTower, unitNum, t)) : [];

  const set = (k, v) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((e) => ({ ...e, [k]: undefined }));
    setFormError("");
  };

  const pickTower = (i) => { setTowerIdx(i); setFloorIdx(null); setUnit(""); setFormError(""); };
  const pickFloor = (i) => { setFloorIdx(i); setUnit(""); setFormError(""); };
  const pickUnit = (u) => {
    setUnit(u);
    setFormError("");
    // Default to whichever slot is still free.
    const owner = slotTaken(towerIdx, u, "OWNER");
    const tenant = slotTaken(towerIdx, u, "TENANT");
    if (owner && !tenant) set("resident_type", "TENANT");
    else if (!owner && tenant) set("resident_type", "OWNER");
  };

  const submit = (e) => {
    e.preventDefault();
    if (!editMode && !unit) { setFormError("Pick a unit first."); return; }
    const errs = validateResident(form);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    if (!editMode && slotTaken(towerIdx, unit, form.resident_type)) {
      setFormError(`Unit ${unit} already has ${form.resident_type === "OWNER" ? "an owner" : "a tenant"}.`);
      return;
    }
    if (editMode) onSave({ ...editResident, ...form });
    else onAdd({ id: Date.now(), tower_idx: towerIdx, unit_number: unit, ...form });
    onClose();
  };

  const locked = !editMode && !unit;

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] grid-rows-[auto_minmax(0,1fr)_auto] gap-0 p-0 sm:max-w-2xl">
        <DialogHeader className="border-b p-6 pr-12">
          <DialogTitle>{editMode ? "Edit resident" : "Add resident"}</DialogTitle>
          <DialogDescription>
            {editMode
              ? `${towers[editResident.tower_idx]?.name || "Tower"} · Unit ${editResident.unit_number}`
              : "Pick the unit, then fill in their details. Nothing is saved until you finish the wizard."}
          </DialogDescription>
        </DialogHeader>

        <form id="add-resident-form" onSubmit={submit} noValidate className="grid content-start gap-6 overflow-y-auto p-6">
          {!editMode && (
            <section className="grid gap-4 rounded-xl border bg-muted/30 p-4">
              {towers.length === 0 ? (
                <p className="text-sm text-muted-foreground">No towers yet. Go back a step to add the unit structure.</p>
              ) : (
                <>
                  <PickerRow label="Tower">
                    {towers.map((t, i) => (
                      <Chip key={i} selected={towerIdx === i} onClick={() => pickTower(i)}>{t.name}</Chip>
                    ))}
                  </PickerRow>
                  {tower && (
                    <PickerRow label="Floor">
                      {floors.map((f, i) => (
                        <Chip key={i} selected={floorIdx === i} onClick={() => pickFloor(i)}>Floor {f.floor_number}</Chip>
                      ))}
                    </PickerRow>
                  )}
                  {floor && (
                    <PickerRow label="Unit">
                      {units.length === 0 ? (
                        <span className="text-sm text-muted-foreground">No units on this floor.</span>
                      ) : units.map((u) => {
                        const full = isFull(towerIdx, u);
                        const partial = isPartial(towerIdx, u);
                        const has = slotTaken(towerIdx, u, "OWNER") ? "Owner" : "Tenant";
                        return (
                          <Chip
                            key={u}
                            selected={unit === u}
                            disabled={full}
                            partial={partial}
                            onClick={() => pickUnit(u)}
                            title={full ? "Has both an owner and a tenant" : partial ? `${has} added; you can add the other` : `Unit ${u}`}
                          >
                            {unit === u && <Check className="size-3.5" aria-hidden="true" />}
                            {u}
                          </Chip>
                        );
                      })}
                    </PickerRow>
                  )}
                  {floor && units.length > 0 && (
                    <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm border border-amber-300 bg-amber-50" aria-hidden="true" /> Owner or tenant added</span>
                      <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm border border-dashed bg-muted" aria-hidden="true" /> Full</span>
                    </p>
                  )}
                </>
              )}
            </section>
          )}

          <fieldset disabled={locked} className={cn("grid gap-3 transition-opacity", locked && "opacity-50")}>
            {!editMode && (
              <legend className="mb-3 text-sm font-semibold text-foreground">
                {unit ? `Resident of unit ${unit}` : "Resident details"}
              </legend>
            )}
            <ResidentFields form={form} set={set} errors={errors} takenTypes={takenTypes} idPrefix="arm" />
          </fieldset>

          <FormError message={formError} />
        </form>

        <DialogFooter className="border-t px-6 py-4">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="add-resident-form">{editMode ? "Save changes" : "Add resident"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
