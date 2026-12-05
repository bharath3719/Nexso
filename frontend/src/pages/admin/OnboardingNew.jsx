/**
 * OnboardingNew.jsx (Nexso Admin)
 * ────────────────────────────────
 * The three-step society setup wizard. Each step saves before moving on, so a
 * society can be left half-done and resumed from the onboarding list
 * (`?societyId=&step=`, step 1-indexed).
 *
 *   1  Building details   POST/PATCH /societies (creating one mints the secretary login, shown once)
 *   2  Unit structure     POST /societies/:id/structure (replaces the towers wholesale)
 *   3  Residents          added one by one or imported from the .xlsx template, then
 *                         POST /societies/:id/residents; plus the gate-guard login
 *
 * Private sub-components live in this file, in step order.
 */

import * as React from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowLeft, ArrowRight, Building2, Check, CircleCheck, Download, FileSpreadsheet, Info, KeyRound,
  Layers, LoaderCircle, Pencil, Plus, ScanEye, Trash2, TriangleAlert, Upload, UserPlus, Users, X,
} from "lucide-react";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { EmptyState } from "@/components/blocks/EmptyState";
import { Field, FormError } from "@/components/blocks/Field";
import { NameAvatar } from "@/components/blocks/NameAvatar";
import { SimpleSelect } from "@/components/blocks/SimpleSelect";
import { AddResidentModal } from "@/components/onboarding/AddResidentModal";
import { GuardAccountCard } from "@/components/onboarding/GuardAccountCard";
import { CONTACT_OPTIONS, TYPE_OPTIONS } from "@/components/onboarding/ResidentFields";
import { CredentialRows, SecretaryCredsDialog } from "@/components/onboarding/SecretaryCredsDialog";
import { StructurePreviewModal } from "@/components/onboarding/StructurePreviewModal";
import { ONBOARDING_STEPS, SOCIETY_TYPE_OPTIONS, SocietyTypeBadge } from "@/components/onboarding/societyParts";
import { api } from "@/services/api";
import {
  BUILDING_FORM_DEFAULTS, XLSX_TABLE_KEYS, XLSX_TABLE_HEADERS, BHK_OPTIONS,
  buildDefaultFloors, initTowers, parseXlsx, generateTemplateXlsx, countTotalUnits,
} from "@/utils/onboardingUtils";
import { validateEmail, validatePhone } from "@/utils/validation";

const PREVIEW_ROWS = 8;

// ─── Stepper ──────────────────────────────────────────────────────────────────

function Stepper({ current }) {
  return (
    <ol className="flex items-center gap-2" aria-label="Setup steps">
      {ONBOARDING_STEPS.map((label, i) => {
        const done = i < current;
        const active = i === current;
        return (
          <li key={label} className="flex flex-1 items-center gap-2 last:flex-none" aria-current={active ? "step" : undefined}>
            <span
              className={cn(
                "flex size-8 shrink-0 items-center justify-center rounded-full border text-sm font-semibold transition-colors",
                done && "border-brand-navy bg-brand-navy text-white",
                active && "border-brand-sky bg-card text-brand-navy ring-4 ring-brand-sky/20",
                !done && !active && "bg-card text-muted-foreground",
              )}
            >
              {done ? <Check className="size-4" aria-hidden="true" /> : i + 1}
            </span>
            <span className={cn("text-sm whitespace-nowrap", active ? "font-semibold text-foreground" : "text-muted-foreground", !active && "max-sm:sr-only")}>
              {label}
            </span>
            {i < ONBOARDING_STEPS.length - 1 && (
              <span aria-hidden="true" className={cn("h-px min-w-4 flex-1", done ? "bg-brand-navy" : "bg-border")} />
            )}
          </li>
        );
      })}
    </ol>
  );
}

function StepSection({ icon: Icon, title, description, children }) {
  return (
    <section className="grid gap-4">
      <div className="flex items-start gap-3">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand-navy/8 text-brand-navy">
          <Icon className="size-4" aria-hidden="true" />
        </span>
        <div>
          <h2 className="text-sm font-semibold text-foreground">{title}</h2>
          {description && <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

function StepFooter({ children, summary }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t bg-muted/30 px-6 py-4">
      <div className="text-sm text-muted-foreground">{summary}</div>
      <div className="ml-auto flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

/**
 * A count with min / max. Keeps its own text so the field can be cleared and
 * retyped; the parent only ever sees a valid number.
 */
function NumberField({ id, label, value, onChange, min = 1, max = 999, hint, info }) {
  const [text, setText] = React.useState(String(value));
  React.useEffect(() => { setText(String(value)); }, [value]);
  const clamp = (n) => Math.min(max, Math.max(min, n));

  return (
    <Field
      label={
        <span className="inline-flex items-center gap-1">
          {label}
          {info && (
            <Tooltip>
              <TooltipTrigger asChild>
                <button type="button" className="rounded-full text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none" aria-label={`About ${label}`}>
                  <Info className="size-3.5" aria-hidden="true" />
                </button>
              </TooltipTrigger>
              <TooltipContent className="max-w-64">{info}</TooltipContent>
            </Tooltip>
          )}
        </span>
      }
      htmlFor={id}
      hint={hint}
    >
      <Input
        id={id}
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          const n = Number(e.target.value);
          if (e.target.value !== "" && Number.isFinite(n) && n >= min && n <= max) onChange(n);
        }}
        onBlur={() => {
          const n = clamp(Number(text) || min);
          setText(String(n));
          if (n !== value) onChange(n);
        }}
      />
    </Field>
  );
}

// ─── Step 1: Building details ─────────────────────────────────────────────────

function Step1({ form, setForm, onNext, loading, error, fieldErrors = {} }) {
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e?.target ? e.target.value : e }));
  const submit = (e) => { e.preventDefault(); onNext(); };

  return (
    <form onSubmit={submit} noValidate>
      <div className="grid gap-8 p-6">
        <StepSection icon={Building2} title="Basic information">
          <div className="grid gap-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <Field label="Society or building name" htmlFor="ob-name" required>
              <Input id="ob-name" placeholder="e.g. Sunrise Residency" value={form.name} onChange={set("name")} autoFocus />
            </Field>
            <Field label="Type" htmlFor="ob-type">
              <SimpleSelect id="ob-type" value={form.society_type} onValueChange={set("society_type")} options={SOCIETY_TYPE_OPTIONS} />
            </Field>
            <Field label="Address" htmlFor="ob-address" className="sm:col-span-2">
              <Textarea id="ob-address" rows={2} placeholder="Full address with city, state and PIN code" value={form.address} onChange={set("address")} />
            </Field>
          </div>
        </StepSection>

        <StepSection
          icon={Layers}
          title="Starting structure"
          description="A first draft of the towers. You can add, remove and rename towers, floors and units in the next step."
        >
          <div className="grid gap-4 sm:grid-cols-3">
            <NumberField
              id="ob-towers" label="Towers" min={1} max={50} hint="Towers, blocks or wings"
              value={form.num_towers} onChange={(v) => setForm((f) => ({ ...f, num_towers: v }))}
              info="Only a starting point. The structure you shape in the next step is what gets saved."
            />
            <NumberField
              id="ob-floors" label="Floors per tower" min={1} max={200} hint="Default floor count"
              value={form.num_floors} onChange={(v) => setForm((f) => ({ ...f, num_floors: v }))}
              info="Each tower starts with this many floors. Add or remove floors per tower in the next step."
            />
            <NumberField
              id="ob-units" label="Units per floor" min={1} max={100} hint="Default units per floor"
              value={form.num_units} onChange={(v) => setForm((f) => ({ ...f, num_units: v }))}
              info="Each floor starts with this many units, numbered 101, 102… You can change the numbers floor by floor next."
            />
          </div>
        </StepSection>

        <StepSection icon={Users} title="Contact" description="The committee member Nexso talks to.">
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Contact person" htmlFor="ob-person">
              <Input id="ob-person" placeholder="e.g. Ramesh Kumar" value={form.contact_person} onChange={set("contact_person")} />
            </Field>
            <Field label="Phone" htmlFor="ob-phone" error={fieldErrors.contact_phone}>
              <Input id="ob-phone" type="tel" inputMode="tel" placeholder="98765 43210" value={form.contact_phone} onChange={set("contact_phone")} aria-invalid={!!fieldErrors.contact_phone} />
            </Field>
            <Field label="Email" htmlFor="ob-email" error={fieldErrors.contact_email}>
              <Input id="ob-email" type="email" placeholder="admin@society.com" value={form.contact_email} onChange={set("contact_email")} aria-invalid={!!fieldErrors.contact_email} />
            </Field>
          </div>
        </StepSection>

        <FormError message={error} />
      </div>

      <StepFooter>
        <Button type="submit" disabled={loading || !form.name?.trim()}>
          {loading && <LoaderCircle className="animate-spin" aria-hidden="true" />}
          Save and continue
          {!loading && <ArrowRight aria-hidden="true" />}
        </Button>
      </StepFooter>
    </form>
  );
}

// ─── Step 2: Unit structure ───────────────────────────────────────────────────

/**
 * Unit numbers for one floor, comma separated. Edited as free text and only
 * parsed on blur: re-deriving the text from the array on every keystroke
 * swallowed the commas as they were typed.
 */
function FloorUnitInput({ id, units, onChange }) {
  const [text, setText] = React.useState(units.join(", "));
  const unitsKey = units.join(",");
  React.useEffect(() => { setText(units.join(", ")); }, [unitsKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const live = text.split(",").map((u) => u.trim()).filter(Boolean).length;
  const commit = () => {
    const parsed = text.split(",").map((u) => u.trim()).filter(Boolean);
    onChange(parsed);
    setText(parsed.join(", "));
  };

  return (
    <div className="relative min-w-0 flex-1">
      <Input
        id={id}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        placeholder="e.g. 101, 102, 103"
        className="pr-20 font-mono text-sm"
        aria-label="Unit numbers, comma separated"
      />
      <span className={cn(
        "pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 rounded-full px-2 py-0.5 text-[11px] font-medium tabular-nums",
        live ? "bg-brand-navy/8 text-brand-navy" : "bg-muted text-muted-foreground",
      )}
      >
        {live} {live === 1 ? "unit" : "units"}
      </span>
    </div>
  );
}

function Step2({ towers, setTowers, onBack, onNext, loading, error }) {
  const [sel, setSel] = React.useState(0);
  const tower = towers[sel] || null;

  const updateSelected = (fn) => setTowers((prev) => prev.map((t, i) => (i === sel ? fn(t) : t)));

  const addTower = () => {
    const letter = String.fromCharCode(65 + towers.length);
    const floors = tower?.floors?.length || 3;
    const units = tower?.floors?.[0]?.units?.length || 4;
    setTowers((prev) => [...prev, { name: `Tower ${letter}`, floors: buildDefaultFloors(floors, units) }]);
    setSel(towers.length);
  };

  const removeTower = (idx) => {
    if (towers.length <= 1) return;
    setTowers((prev) => prev.filter((_, i) => i !== idx));
    setSel((s) => (idx < s || s >= towers.length - 1 ? Math.max(0, s - 1) : s));
  };

  const addFloor = () => {
    const current = tower?.floors || [];
    const existing = new Set(current.map((f) => f.floor_number));
    let next = 1;
    while (existing.has(next)) next++;
    const count = current[0]?.units?.length || 4;
    const units = Array.from({ length: count }, (_, ui) => `${next}${String(ui + 1).padStart(2, "0")}`);
    updateSelected((t) => ({
      ...t,
      floors: [...t.floors, { floor_number: next, units }].sort((a, b) => a.floor_number - b.floor_number),
    }));
  };

  // Live while typing, no validation yet…
  const setFloorNumber = (fi, n) =>
    updateSelected((t) => ({ ...t, floors: t.floors.map((f, i) => (i === fi ? { ...f, floor_number: n } : f)) }));

  // …then on blur, move a duplicate to the nearest free number and re-sort.
  const commitFloorNumber = (fi) =>
    updateSelected((t) => {
      const entered = t.floors[fi]?.floor_number ?? 1;
      const others = new Set(t.floors.filter((_, i) => i !== fi).map((f) => f.floor_number));
      let resolved = entered;
      if (others.has(resolved)) {
        for (let d = 1; d <= 999; d++) {
          if (!others.has(entered + d)) { resolved = entered + d; break; }
          if (entered - d >= 1 && !others.has(entered - d)) { resolved = entered - d; break; }
        }
      }
      const floors = t.floors
        .map((f, i) => (i === fi ? { ...f, floor_number: resolved } : f))
        .sort((a, b) => a.floor_number - b.floor_number);
      return { ...t, floors };
    });

  const setFloorUnits = (fi, units) =>
    updateSelected((t) => ({ ...t, floors: t.floors.map((f, i) => (i === fi ? { ...f, units } : f)) }));

  const removeFloor = (fi) => {
    if ((tower?.floors?.length || 0) <= 1) return;
    updateSelected((t) => ({ ...t, floors: t.floors.filter((_, i) => i !== fi) }));
  };

  const totalUnits = countTotalUnits(towers);

  return (
    <div className="@container/wizard">
      <div className="grid gap-6 p-6 @3xl/wizard:grid-cols-[15rem_minmax(0,1fr)]">
        {/* Towers */}
        <aside className="grid content-start gap-2">
          <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">Towers</p>
          <ul className="flex gap-2 overflow-x-auto pb-1 @3xl/wizard:grid @3xl/wizard:overflow-visible @3xl/wizard:pb-0">
            {towers.map((t, i) => (
              <li key={i} className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => setSel(i)}
                  aria-pressed={i === sel}
                  className={cn(
                    "w-full min-w-36 rounded-lg border px-3 py-2 pr-9 text-left transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                    i === sel ? "border-brand-navy bg-secondary" : "bg-card hover:bg-accent",
                  )}
                >
                  <span className="block truncate text-sm font-medium text-foreground">{t.name || "Untitled tower"}</span>
                  <span className="block text-xs text-muted-foreground tabular-nums">
                    {t.floors.length} fl · {t.floors.reduce((n, f) => n + f.units.length, 0)} units
                  </span>
                </button>
                {towers.length > 1 && (
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    className="absolute top-1/2 right-1.5 -translate-y-1/2 text-muted-foreground hover:text-destructive"
                    onClick={() => removeTower(i)}
                    aria-label={`Remove ${t.name}`}
                  >
                    <X aria-hidden="true" />
                  </Button>
                )}
              </li>
            ))}
          </ul>
          <Button variant="outline" size="sm" onClick={addTower} className="w-fit @3xl/wizard:w-full">
            <Plus aria-hidden="true" />
            Add tower
          </Button>
        </aside>

        {/* Selected tower */}
        {tower && (
          <div className="grid content-start gap-4">
            <div className="flex flex-wrap items-end gap-3">
              <Field label="Tower name" htmlFor="ob-tower-name" className="min-w-48 flex-1">
                <Input id="ob-tower-name" value={tower.name} onChange={(e) => updateSelected((t) => ({ ...t, name: e.target.value }))} />
              </Field>
              <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground tabular-nums">
                {tower.floors.length} {tower.floors.length === 1 ? "floor" : "floors"}
              </span>
              <Button variant="outline" onClick={addFloor}>
                <Plus aria-hidden="true" />
                Add floor
              </Button>
            </div>

            <p className="flex items-start gap-2 rounded-lg bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
              <Info className="mt-px size-3.5 shrink-0" aria-hidden="true" />
              Change a floor's number on the left. Type unit numbers separated by commas; they're saved when you leave the field.
            </p>

            <ul className="grid gap-2">
              {tower.floors.map((floor, fi) => (
                <li key={fi} className="flex items-center gap-2 rounded-lg border bg-card p-2">
                  <label className="flex shrink-0 items-center gap-1.5 pl-1 text-xs text-muted-foreground">
                    Floor
                    <Input
                      type="number"
                      min={0}
                      value={floor.floor_number}
                      onChange={(e) => setFloorNumber(fi, Number(e.target.value))}
                      onBlur={() => commitFloorNumber(fi)}
                      className="h-8 w-16 text-center font-semibold tabular-nums"
                      aria-label={`Floor number, row ${fi + 1}`}
                    />
                  </label>
                  <FloorUnitInput id={`ob-floor-${fi}`} units={floor.units} onChange={(u) => setFloorUnits(fi, u)} />
                  {tower.floors.length > 1 && (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      className="text-muted-foreground hover:text-destructive"
                      onClick={() => removeFloor(fi)}
                      aria-label={`Remove floor ${floor.floor_number}`}
                    >
                      <Trash2 aria-hidden="true" />
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {error && <div className="px-6 pb-4"><FormError message={error} /></div>}

      <StepFooter
        summary={
          <span className="tabular-nums">
            <strong className="font-semibold text-foreground">{totalUnits}</strong> units in{" "}
            <strong className="font-semibold text-foreground">{towers.length}</strong> {towers.length === 1 ? "tower" : "towers"}
          </span>
        }
      >
        <Button variant="outline" onClick={onBack}>
          <ArrowLeft aria-hidden="true" />
          Back
        </Button>
        <Button onClick={onNext} disabled={loading || totalUnits === 0}>
          {loading && <LoaderCircle className="animate-spin" aria-hidden="true" />}
          Save and continue
          {!loading && <ArrowRight aria-hidden="true" />}
        </Button>
      </StepFooter>
    </div>
  );
}

// ─── Excel preview validation ─────────────────────────────────────────────────

function validateRowPhone(data) {
  const phone = (data.phone || "").replace(/[\s\-().+]/g, "");
  if (phone && !/^\d{10}$/.test(phone)) return "Phone must be exactly 10 digits";
  return null;
}

function validateRowEmail(data) {
  const email = (data.email || "").trim();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "Enter a valid email address";
  return null;
}

function validateRowAadhar(data) {
  const aadhar = (data.aadhar_number || "").replace(/\s/g, "");
  if (aadhar && !/^\d{12}$/.test(aadhar)) return "Aadhar must be exactly 12 digits";
  return null;
}

function validateRowMaintenance(data) {
  if ((data.maintenance_enabled || "").toUpperCase() !== "YES") return null;
  const errs = {};
  const amount = Number(data.maintenance_amount);
  if (!data.maintenance_amount || amount <= 0) errs.maintenance_amount = "Amount required when maintenance is enabled";
  const day = Number(data.maintenance_due_day);
  if (!data.maintenance_due_day || day < 1 || day > 28) errs.maintenance_due_day = "Due day must be between 1 and 28";
  return errs;
}

function validateRowStructure(data, towers) {
  if (!towers.length) return null;
  const towerName = (data.tower || "").trim();
  const towerObj = towerName ? towers.find((t) => t.name.toLowerCase() === towerName.toLowerCase()) : null;
  if (towerName && !towerObj) return { tower: `Tower "${towerName}" not found in your building structure` };
  if (!towerObj) return null;

  const rawFloor = data.floor !== undefined && data.floor !== "" ? data.floor : null;
  if (rawFloor === null) return null;

  const floorObj = towerObj.floors.find((f) => f.floor_number === Number(rawFloor));
  if (!floorObj) return { floor: `Floor ${rawFloor} doesn't exist in ${towerObj.name}` };

  if (data.unit_number) {
    const unitStr = String(data.unit_number).trim().toLowerCase();
    const found = floorObj.units.some((u) => String(u).trim().toLowerCase() === unitStr);
    if (!found) return { unit_number: `Unit ${data.unit_number} not on Floor ${rawFloor} of ${towerObj.name}` };
  }
  return null;
}

/**
 * { fieldKey: message } for every invalid field in a preview row. `towers`
 * (the step-2 structure) enables the tower / floor / unit checks.
 */
function validatePreviewRow(data, towers = []) {
  const errs = {};
  if (!(data.resident_name || data.name || "").trim()) errs.resident_name = "Name is required";
  const phoneErr = validateRowPhone(data);   if (phoneErr)  errs.phone = phoneErr;
  const emailErr = validateRowEmail(data);   if (emailErr)  errs.email = emailErr;
  const aadharErr = validateRowAadhar(data); if (aadharErr) errs.aadhar_number = aadharErr;
  const maintErrs = validateRowMaintenance(data);        if (maintErrs)  Object.assign(errs, maintErrs);
  const structErrs = validateRowStructure(data, towers); if (structErrs) Object.assign(errs, structErrs);
  return errs;
}

const isFilled = (r) => (r.resident_name || r.name || "").trim() !== "";

// ─── Step 3: one preview row in a dialog ─────────────────────────────────────

const BHK_SELECT = [{ value: "", label: "Not set" }, ...BHK_OPTIONS.map((b) => ({ value: b, label: b }))];
const DUE_DAYS = [{ value: "", label: "—" }, ...Array.from({ length: 28 }, (_, i) => ({ value: String(i + 1), label: String(i + 1) }))];

function PreviewRowDialog({ row, towers, onSave, onClose }) {
  const [data, setData] = React.useState(() => ({ ...row }));
  const [errors, setErrors] = React.useState({});
  const set = (k) => (v) => {
    const value = v?.target ? v.target.value : v;
    setData((d) => ({ ...d, [k]: value }));
    setErrors((e) => ({ ...e, [k]: undefined }));
  };

  const tower = towers.find((t) => t.name.toLowerCase() === String(data.tower || "").toLowerCase()) || null;
  const floor = tower?.floors.find((f) => f.floor_number === Number(data.floor)) || null;
  const maintOn = String(data.maintenance_enabled || "").toUpperCase() === "YES";

  // Show the row's problems as soon as it opens.
  React.useEffect(() => { setErrors(validatePreviewRow(row, towers)); }, [row, towers]);

  const save = (e) => {
    e.preventDefault();
    const errs = validatePreviewRow(data, towers);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    onSave(data);
  };

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] grid-rows-[auto_minmax(0,1fr)_auto] gap-0 p-0 sm:max-w-2xl">
        <DialogHeader className="border-b p-6 pr-12">
          <DialogTitle>Fix this row</DialogTitle>
          <DialogDescription>Changes stay in the preview until you confirm the import.</DialogDescription>
        </DialogHeader>
        <form id="preview-row-form" onSubmit={save} noValidate className="grid content-start gap-4 overflow-y-auto p-6 sm:grid-cols-3">
          <Field label="Tower" htmlFor="pr-tower" error={errors.tower}>
            <SimpleSelect
              id="pr-tower"
              value={tower ? tower.name : ""}
              onValueChange={(v) => { set("tower")(v); set("floor")(""); set("unit_number")(""); }}
              options={towers.map((t) => ({ value: t.name, label: t.name }))}
              placeholder={data.tower ? `“${data.tower}” (not found)` : "Pick a tower"}
              aria-invalid={!!errors.tower}
            />
          </Field>
          <Field label="Floor" htmlFor="pr-floor" error={errors.floor}>
            <SimpleSelect
              id="pr-floor"
              value={floor ? String(floor.floor_number) : ""}
              onValueChange={(v) => { set("floor")(v); set("unit_number")(""); }}
              options={[{ value: "", label: "—" }, ...(tower?.floors || []).map((f) => ({ value: String(f.floor_number), label: `Floor ${f.floor_number}` }))]}
              disabled={!tower}
              aria-invalid={!!errors.floor}
            />
          </Field>
          <Field label="Unit" htmlFor="pr-unit" error={errors.unit_number}>
            {floor?.units?.length ? (
              <SimpleSelect
                id="pr-unit"
                value={String(data.unit_number || "")}
                onValueChange={set("unit_number")}
                options={[{ value: "", label: "—" }, ...floor.units.map((u) => ({ value: String(u), label: String(u) }))]}
                aria-invalid={!!errors.unit_number}
              />
            ) : (
              <Input id="pr-unit" value={data.unit_number || ""} onChange={set("unit_number")} placeholder="Pick a floor first" aria-invalid={!!errors.unit_number} />
            )}
          </Field>

          <Field label="Name" htmlFor="pr-name" required error={errors.resident_name} className="sm:col-span-3">
            <Input id="pr-name" value={data.resident_name || data.name || ""} onChange={set("resident_name")} aria-invalid={!!errors.resident_name} />
          </Field>
          <Field label="Phone" htmlFor="pr-phone" error={errors.phone}>
            <Input id="pr-phone" type="tel" value={data.phone || ""} onChange={set("phone")} aria-invalid={!!errors.phone} />
          </Field>
          <Field label="Email" htmlFor="pr-email" error={errors.email} className="sm:col-span-2">
            <Input id="pr-email" type="email" value={data.email || ""} onChange={set("email")} aria-invalid={!!errors.email} />
          </Field>
          <Field label="Type" htmlFor="pr-type">
            <SimpleSelect id="pr-type" value={String(data.type || "OWNER").toUpperCase()} onValueChange={set("type")} options={TYPE_OPTIONS} />
          </Field>
          <Field label="Preferred contact" htmlFor="pr-contact">
            <SimpleSelect id="pr-contact" value={String(data.preferred_contact || "WHATSAPP").toUpperCase()} onValueChange={set("preferred_contact")} options={CONTACT_OPTIONS} />
          </Field>
          <Field label="House size" htmlFor="pr-bhk">
            <SimpleSelect id="pr-bhk" value={data.bhk || ""} onValueChange={set("bhk")} options={BHK_SELECT} />
          </Field>
          <Field label="Aadhaar" htmlFor="pr-aadhar" error={errors.aadhar_number} className="sm:col-span-2">
            <Input id="pr-aadhar" value={data.aadhar_number || ""} onChange={set("aadhar_number")} aria-invalid={!!errors.aadhar_number} />
          </Field>
          <Field label="Family" htmlFor="pr-family">
            <Input id="pr-family" type="number" min={0} max={20} value={data.family_members || ""} onChange={set("family_members")} />
          </Field>

          <div className="grid gap-4 rounded-lg border p-4 sm:col-span-3 sm:grid-cols-3">
            <label htmlFor="pr-maint" className="flex items-center justify-between gap-3 text-sm font-medium sm:col-span-3">
              Collect monthly maintenance
              <Switch id="pr-maint" checked={maintOn} onCheckedChange={(c) => set("maintenance_enabled")(c ? "YES" : "NO")} />
            </label>
            {maintOn && (
              <>
                <Field label="Amount (₹)" htmlFor="pr-amount" error={errors.maintenance_amount}>
                  <Input id="pr-amount" type="number" min={0} value={data.maintenance_amount || ""} onChange={set("maintenance_amount")} aria-invalid={!!errors.maintenance_amount} />
                </Field>
                <Field label="Due day" htmlFor="pr-due" error={errors.maintenance_due_day}>
                  <SimpleSelect id="pr-due" value={data.maintenance_due_day ? String(data.maintenance_due_day) : ""} onValueChange={set("maintenance_due_day")} options={DUE_DAYS} aria-invalid={!!errors.maintenance_due_day} />
                </Field>
              </>
            )}
          </div>
        </form>
        <DialogFooter className="border-t px-6 py-4">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="preview-row-form">Save row</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Step 3: Residents ────────────────────────────────────────────────────────

function ResidentRow({ r, towers, onEdit, onRemove }) {
  const where = [r.tower || towers[r.tower_idx]?.name, r.floor ? `Floor ${r.floor}` : null, r.unit_number ? `Unit ${r.unit_number}` : null]
    .filter(Boolean).join(" · ");
  const owner = r.resident_type !== "TENANT";
  return (
    <li className="flex min-w-0 items-center gap-3 rounded-lg border bg-card px-3 py-2.5">
      <NameAvatar name={r.name} className="size-9 text-xs" />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="truncate text-sm font-medium text-foreground">{r.name}</span>
          <span className={cn("rounded-full px-1.5 py-px text-[11px] font-medium ring-1 ring-inset", owner ? "bg-sky-50 text-sky-700 ring-sky-600/20" : "bg-violet-50 text-violet-700 ring-violet-600/20")}>
            {owner ? "Owner" : "Tenant"}
          </span>
          {r.bhk && <span className="text-[11px] text-muted-foreground">{r.bhk}</span>}
        </div>
        <p className="truncate text-xs text-muted-foreground tabular-nums">
          {[where, r.phone, r.email].filter(Boolean).join(" · ")}
        </p>
      </div>
      <Button variant="ghost" size="icon-sm" className="text-muted-foreground" onClick={() => onEdit(r)} aria-label={`Edit ${r.name}`}>
        <Pencil aria-hidden="true" />
      </Button>
      <Button variant="ghost" size="icon-sm" className="text-muted-foreground hover:text-destructive" onClick={() => onRemove(r.id)} aria-label={`Remove ${r.name}`}>
        <Trash2 aria-hidden="true" />
      </Button>
    </li>
  );
}

function Step3({ societyId, towers, residents, setResidents, onBack, onFinish, loading, error }) {
  const [mode, setMode]                 = React.useState("manual");
  const [csvPreview, setCsvPreview]     = React.useState(null);
  const [fileError, setFileError]       = React.useState("");
  const [showAll, setShowAll]           = React.useState(false);
  const [editRowIdx, setEditRowIdx]     = React.useState(null);
  const [showAddModal, setShowAddModal] = React.useState(false);
  const [addPreset, setAddPreset]       = React.useState(null);
  const [editResident, setEditResident] = React.useState(null);
  const [showPreview, setShowPreview]   = React.useState(false);
  const [dragging, setDragging]         = React.useState(false);
  const fileRef = React.useRef(null);

  // Errors for every filled row: they highlight the row and block the import.
  const rowErrors = React.useMemo(
    () => (csvPreview || []).map((row) => (isFilled(row) ? validatePreviewRow(row, towers) : {})),
    [csvPreview, towers],
  );
  const errorRowCount = rowErrors.filter((e) => Object.keys(e).length > 0).length;

  const openAddModal = (preset = null) => { setAddPreset(preset); setShowPreview(false); setShowAddModal(true); };
  const handleEditSave = (updated) => setResidents((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
  const removeRow = (id) => setResidents((prev) => prev.filter((r) => r.id !== id));

  const readFile = (file) => {
    if (!file) return;
    setFileError("");
    const reader = new FileReader();
    reader.onload = async (ev) => {
      try {
        setCsvPreview(await parseXlsx(ev.target.result));
        setShowAll(false);
      } catch {
        setFileError("Couldn't read that file. Use the .xlsx template from Download template.");
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const resetFile = () => {
    setCsvPreview(null);
    setShowAll(false);
    setEditRowIdx(null);
    if (fileRef.current) fileRef.current.value = "";
  };

  const confirmImport = () => {
    if (!csvPreview) return;
    // The template lists every unit; only the rows with a name are residents.
    const filled = csvPreview.filter(isFilled);
    setResidents(filled.map((r, i) => {
      const towerName = (r.tower || "").trim();
      const tower_idx = towerName
        ? Math.max(0, towers.findIndex((t) => t.name.toLowerCase() === towerName.toLowerCase()))
        : 0;
      // "YES" / "yes" / "true" / "1" all switch maintenance on
      const rawEnabled = String(r.maintenance_enabled || "").trim().toUpperCase();
      const maintEnabled = rawEnabled === "YES" || rawEnabled === "TRUE" || rawEnabled === "1";
      return {
        id:                  Date.now() + i,
        tower_idx,
        // keep the sheet's tower name so the backend can do a precise lookup
        tower:               towerName || towers[tower_idx]?.name || "",
        floor:               r.floor || "",
        unit_number:         r.unit_number || "",
        name:                r.resident_name || r.name || "",
        phone:               r.phone || "",
        email:               r.email || "",
        aadhar_number:       r.aadhar_number || "",
        preferred_contact:   (r.preferred_contact || "WHATSAPP").toUpperCase(),
        bhk:                 r.bhk || "",
        resident_type:       (r.type || "OWNER").toUpperCase(),
        family_members:      Number(r.family_members || 0),
        maintenance_enabled: maintEnabled,
        maintenance_amount:  r.maintenance_amount !== "" && r.maintenance_amount != null ? Number(r.maintenance_amount) || null : null,
        maintenance_due_day: r.maintenance_due_day !== "" && r.maintenance_due_day != null ? Number(r.maintenance_due_day) || null : null,
      };
    }));
    resetFile();
    setMode("manual");
  };

  const downloadTemplate = async () => {
    setFileError("");
    let bytes;
    try {
      bytes = await generateTemplateXlsx(towers);
    } catch {
      setFileError("Couldn't build the template. Check your connection and try again.");
      return;
    }
    const blob = new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "residents_template.xlsx";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const totalUnits = countTotalUnits(towers);
  const filledCount = csvPreview ? csvPreview.filter(isFilled).length : 0;
  const shownRows = csvPreview ? (showAll ? csvPreview : csvPreview.slice(0, PREVIEW_ROWS)) : [];

  return (
    <>
      <div className="grid gap-6 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Tabs value={mode} onValueChange={setMode}>
            <TabsList>
              <TabsTrigger value="manual" className="px-3"><UserPlus aria-hidden="true" /> One by one</TabsTrigger>
              <TabsTrigger value="csv" className="px-3"><FileSpreadsheet aria-hidden="true" /> Import from Excel</TabsTrigger>
            </TabsList>
          </Tabs>
          <div className="flex flex-wrap gap-2">
            {mode === "csv" && (
              <Button variant="outline" size="sm" onClick={downloadTemplate} title={`A template with all ${totalUnits} units filled in`}>
                <Download aria-hidden="true" />
                Download template
                <span className="rounded-full bg-emerald-50 px-1.5 text-[11px] font-semibold text-emerald-700 tabular-nums">{totalUnits} units</span>
              </Button>
            )}
            <Button variant="outline" size="sm" onClick={() => setShowPreview(true)}>
              <ScanEye aria-hidden="true" />
              Preview structure
            </Button>
          </div>
        </div>

        {mode === "manual" && (
          residents.length === 0 ? (
            <EmptyState
              icon={Users}
              title="No residents added yet"
              className="rounded-xl border border-dashed py-12"
              action={<Button onClick={() => openAddModal(null)}><Plus aria-hidden="true" /> Add first resident</Button>}
            >
              Pick a unit and fill in who lives there, or switch to Import from Excel to load everyone at once.
            </EmptyState>
          ) : (
            <div className="grid gap-3">
              <ul className="grid grid-cols-[minmax(0,1fr)] gap-2">
                {residents.map((r) => (
                  <ResidentRow key={r.id} r={r} towers={towers} onEdit={setEditResident} onRemove={removeRow} />
                ))}
              </ul>
              <Button variant="outline" onClick={() => openAddModal(null)} className="w-fit">
                <Plus aria-hidden="true" />
                Add another resident
              </Button>
            </div>
          )
        )}

        {mode === "csv" && !csvPreview && (
          <div
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => { e.preventDefault(); setDragging(false); readFile(e.dataTransfer.files?.[0]); }}
            className={cn(
              "grid justify-items-center gap-3 rounded-xl border-2 border-dashed px-6 py-12 text-center transition-colors",
              dragging ? "border-brand-sky bg-brand-sky/5" : "border-border bg-muted/30",
            )}
          >
            <span className="flex size-12 items-center justify-center rounded-full bg-card text-brand-navy shadow-xs">
              <Upload className="size-5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-sm font-medium text-foreground">Drop the filled-in template here</p>
              <p className="mt-0.5 text-xs text-muted-foreground">.xlsx only. Download the template first: it lists every unit.</p>
            </div>
            <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()}>Choose file</Button>
            <input
              ref={fileRef}
              type="file"
              accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              className="sr-only"
              tabIndex={-1}
              onChange={(e) => readFile(e.target.files?.[0])}
            />
            <FormError message={fileError} />
          </div>
        )}

        {mode === "csv" && csvPreview && (
          <div className="grid gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="flex items-center gap-2 text-sm text-foreground">
                <CircleCheck className="size-4 text-emerald-600" aria-hidden="true" />
                <strong className="font-semibold">{filledCount} residents</strong> to import
                {csvPreview.length > filledCount && (
                  <span className="text-muted-foreground">· {csvPreview.length - filledCount} empty rows skipped</span>
                )}
              </p>
              <Button variant="outline" size="sm" onClick={resetFile}>
                <Upload aria-hidden="true" />
                Choose another file
              </Button>
            </div>

            <div className="overflow-hidden rounded-xl border">
              <Table className="min-w-[72rem] text-xs">
                <TableHeader>
                  <TableRow className="bg-muted/50 hover:bg-muted/50">
                    {XLSX_TABLE_HEADERS.map((h) => (
                      <TableHead key={h} className="h-9 text-xs font-medium whitespace-nowrap text-muted-foreground first:pl-4">{h}</TableHead>
                    ))}
                    {/* actions stay pinned to the right edge while the wide table scrolls */}
                    <TableHead className="sticky right-0 h-9 w-24 bg-muted pr-4 shadow-[-1px_0_0_var(--color-border)]"><span className="sr-only">Actions</span></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {shownRows.map((r, i) => {
                    const errs = rowErrors[i] || {};
                    const bad = Object.keys(errs).length > 0;
                    return (
                      <TableRow key={i} className={cn(bad && "bg-amber-50/70 hover:bg-amber-50")}>
                        {XLSX_TABLE_KEYS.map((k) => (
                          <TableCell
                            key={k}
                            title={errs[k] || undefined}
                            className={cn("py-2 whitespace-nowrap first:pl-4", errs[k] ? "font-medium text-destructive" : "text-foreground/80", !r[k] && "text-muted-foreground")}
                          >
                            {r[k] || "—"}
                          </TableCell>
                        ))}
                        <TableCell className={cn("sticky right-0 py-1 pr-4 shadow-[-1px_0_0_var(--color-border)]", bad ? "bg-amber-50" : "bg-card")}>
                          <div className="flex items-center justify-end gap-0.5">
                            {bad && (
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <span tabIndex={0} className="mr-1 rounded text-amber-600 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none" aria-label={`Row problems: ${Object.values(errs).join("; ")}`}>
                                    <TriangleAlert className="size-4" aria-hidden="true" />
                                  </span>
                                </TooltipTrigger>
                                <TooltipContent className="max-w-72">
                                  <ul className="grid gap-0.5">{Object.values(errs).map((m) => <li key={m}>{m}</li>)}</ul>
                                </TooltipContent>
                              </Tooltip>
                            )}
                            <Button variant="ghost" size="icon-sm" className="size-7 text-muted-foreground" onClick={() => setEditRowIdx(i)} aria-label={`Edit row ${i + 1}`}>
                              <Pencil aria-hidden="true" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              className="size-7 text-muted-foreground hover:text-destructive"
                              onClick={() => setCsvPreview((prev) => prev.filter((_, j) => j !== i))}
                              aria-label={`Delete row ${i + 1}`}
                            >
                              <Trash2 aria-hidden="true" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
              {csvPreview.length > PREVIEW_ROWS && (
                <button
                  type="button"
                  onClick={() => setShowAll((v) => !v)}
                  className="w-full border-t bg-muted/30 px-4 py-2.5 text-xs font-medium text-brand-navy transition-colors hover:bg-muted/60"
                >
                  {showAll ? "Show fewer rows" : `Show all ${csvPreview.length} rows`}
                </button>
              )}
            </div>

            {errorRowCount > 0 && (
              <div role="alert" className="flex gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden="true" />
                <p>
                  <strong className="font-semibold">{errorRowCount} {errorRowCount === 1 ? "row has" : "rows have"} problems.</strong>{" "}
                  Point at the warning icon to see what's wrong, then use the pencil to fix it. Rows with a wrong floor, unit or phone can't be imported.
                </p>
              </div>
            )}

            <div>
              <Button onClick={confirmImport} disabled={errorRowCount > 0 || filledCount === 0}>
                {errorRowCount > 0 ? <TriangleAlert aria-hidden="true" /> : <Check aria-hidden="true" />}
                {errorRowCount > 0
                  ? `Fix ${errorRowCount} ${errorRowCount === 1 ? "row" : "rows"} to import`
                  : `Add ${filledCount} residents`}
              </Button>
            </div>
          </div>
        )}

        <FormError message={error} />

        <GuardAccountCard societyId={societyId} className="shadow-none" />
      </div>

      <StepFooter
        summary={
          <span className="flex items-center gap-1.5">
            <Users className="size-4" aria-hidden="true" />
            {residents.length} {residents.length === 1 ? "resident" : "residents"} ready to import
          </span>
        }
      >
        <Button variant="outline" onClick={onBack}>
          <ArrowLeft aria-hidden="true" />
          Back
        </Button>
        <Button onClick={onFinish} disabled={loading}>
          {loading ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <Check aria-hidden="true" />}
          {residents.length === 0 ? "Skip and finish" : "Finish and import"}
        </Button>
      </StepFooter>

      {showAddModal && (
        <AddResidentModal
          towers={towers}
          residents={residents}
          initialTowerIdx={addPreset?.towerIdx ?? 0}
          initialFloorIdx={addPreset?.floorIdx ?? null}
          initialUnit={addPreset?.unit ?? ""}
          onAdd={(r) => setResidents((prev) => [...prev, r])}
          onClose={() => { setShowAddModal(false); setAddPreset(null); }}
        />
      )}
      {editResident && (
        <AddResidentModal
          towers={towers}
          residents={residents}
          editResident={editResident}
          onSave={handleEditSave}
          onClose={() => setEditResident(null)}
        />
      )}
      {showPreview && (
        <StructurePreviewModal
          towers={towers}
          residents={residents}
          onClose={() => setShowPreview(false)}
          onUnitClick={(ti, fi, unit) => openAddModal({ towerIdx: ti, floorIdx: fi, unit })}
        />
      )}
      {editRowIdx !== null && csvPreview?.[editRowIdx] && (
        <PreviewRowDialog
          row={csvPreview[editRowIdx]}
          towers={towers}
          onClose={() => setEditRowIdx(null)}
          onSave={(data) => {
            setCsvPreview((prev) => prev.map((r, i) => (i === editRowIdx ? data : r)));
            setEditRowIdx(null);
          }}
        />
      )}
    </>
  );
}

// ─── Done ─────────────────────────────────────────────────────────────────────

function SuccessScreen({ society, totalUnits, totalResidents, secretaryCreds, onResetCreds, resetCredsLoading }) {
  const stats = [
    { label: "Units created",   value: totalUnits },
    { label: "Residents added", value: totalResidents },
    { label: "Towers",          value: society?.num_towers || 1 },
  ];

  return (
    <Card className="mx-auto w-full max-w-xl items-center gap-6 px-6 py-10 text-center">
      <span className="flex size-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 ring-8 ring-emerald-50/50">
        <CircleCheck className="size-8" aria-hidden="true" />
      </span>
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Onboarding complete</h1>
        <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
          {society?.name} is set up with its units and residents.
        </p>
      </div>

      <dl className="grid w-full grid-cols-3 divide-x rounded-xl border">
        {stats.map((s) => (
          <div key={s.label} className="px-3 py-3">
            <dd className="text-2xl font-semibold text-foreground tabular-nums">{s.value}</dd>
            <dt className="text-xs text-muted-foreground">{s.label}</dt>
          </div>
        ))}
      </dl>

      <div className="grid w-full gap-3 rounded-xl border bg-muted/30 p-4 text-left">
        <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <KeyRound className="size-4 text-brand-navy" aria-hidden="true" />
          Secretary login
        </p>
        {secretaryCreds ? (
          <CredentialRows username={secretaryCreds.username} password={secretaryCreds.tempPassword} />
        ) : (
          <p className="text-sm text-muted-foreground">
            Username <strong className="font-mono font-semibold text-foreground">{society?.building_id}</strong>.
            The password was shown when the society was created; reset it to get a new one.
          </p>
        )}
        <Button variant="outline" size="sm" className="w-fit" onClick={onResetCreds} disabled={resetCredsLoading}>
          {resetCredsLoading ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <KeyRound aria-hidden="true" />}
          {resetCredsLoading ? "Generating…" : "Reset password"}
        </Button>
      </div>

      <div className="flex flex-wrap justify-center gap-2">
        <Button variant="outline" asChild>
          <Link to="/onboarding"><ArrowLeft aria-hidden="true" /> All societies</Link>
        </Button>
        {society?.id && (
          <Button asChild>
            <Link to={`/onboarding/${society.id}`}>Open society <ArrowRight aria-hidden="true" /></Link>
          </Button>
        )}
      </div>
    </Card>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export function OnboardingNewPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const urlSocietyId = searchParams.get("societyId") || null;
  // URL step is 1-indexed (step=2 → unit structure)
  const urlStep = Math.max(0, Math.min(2, Number(searchParams.get("step") || 1) - 1));

  const [currentStep,     setCurrentStep    ] = React.useState(urlSocietyId ? urlStep : 0);
  const [loading,         setLoading        ] = React.useState(false);
  const [loadingExisting, setLoadingExisting] = React.useState(!!urlSocietyId);
  const [error,           setError          ] = React.useState(null);
  const [societyId,       setSocietyId      ] = React.useState(urlSocietyId);
  const [createdSociety,  setCreatedSociety ] = React.useState(null);
  const [done,            setDone           ] = React.useState(false);
  const [doneStats,       setDoneStats      ] = React.useState({ units: 0, residents: 0 });
  const [secretaryCreds,  setSecretaryCreds ] = React.useState(null); // { username, tempPassword }
  // Shown right after step 1 creates a society; closing it moves on to step 2.
  const [credsModalOpen,  setCredsModalOpen ] = React.useState(false);
  const [resetCredsLoading, setResetCredsLoading] = React.useState(false);

  const [buildingForm,     setBuildingForm    ] = React.useState(BUILDING_FORM_DEFAULTS);
  const [step1FieldErrors, setStep1FieldErrors] = React.useState({});
  const [towers,           setTowers          ] = React.useState(() => initTowers(2, 5, 4));
  const [residents,        setResidents       ] = React.useState([]);

  // Loading an existing society must not re-seed the towers from the counts.
  const skipTowerSeed = React.useRef(false);

  React.useEffect(() => {
    if (skipTowerSeed.current) { skipTowerSeed.current = false; return; }
    setTowers(initTowers(
      Number(buildingForm.num_towers) || 1,
      Number(buildingForm.num_floors) || 1,
      Number(buildingForm.num_units)  || 4,
    ));
  }, [buildingForm.num_towers, buildingForm.num_floors, buildingForm.num_units]);

  // Resuming from the onboarding list: load what's saved so far.
  React.useEffect(() => {
    if (!urlSocietyId) return;
    (async () => {
      try {
        setLoadingExisting(true);
        const { society, towers: existingTowers } = await api.onboarding.getSociety(urlSocietyId);
        skipTowerSeed.current = true;
        setBuildingForm({
          name:           society.name           || "",
          address:        society.address        || "",
          society_type:   society.society_type   || "APARTMENT",
          num_towers:     society.num_towers     || 2,
          num_floors:     society.num_floors     || 5,
          num_units:      society.num_units      || 4,
          contact_person: society.contact_person || "",
          contact_phone:  society.contact_phone  || "",
          contact_email:  society.contact_email  || "",
        });
        setCreatedSociety(society);
        if (existingTowers?.length) {
          setTowers(existingTowers.map((t) => ({
            name:   t.name,
            floors: (t.floors || []).map((f) => ({
              floor_number: f.floor_number,
              units:        (f.units || []).map((u) => u.unit_number),
            })),
          })));
        }
      } catch {
        setError("Failed to load society details. You can still continue.");
      } finally {
        setLoadingExisting(false);
      }
    })();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlSocietyId]);

  // ── Steps ─────────────────────────────────────────────────────────────────

  const handleStep1Next = async () => {
    if (!buildingForm.name?.trim()) return;

    // Phone and email are optional but must be valid when given.
    const errs = {};
    const phoneErr = validatePhone(buildingForm.contact_phone);
    const emailErr = validateEmail(buildingForm.contact_email);
    if (phoneErr) errs.contact_phone = phoneErr;
    if (emailErr) errs.contact_email = emailErr;
    if (Object.keys(errs).length) { setStep1FieldErrors(errs); return; }
    setStep1FieldErrors({});

    setLoading(true); setError(null);
    try {
      const data = societyId
        ? await api.onboarding.updateSociety(societyId, buildingForm)
        : await api.onboarding.createSociety(buildingForm);
      setSocietyId(data.society.id);
      setCreatedSociety(data.society);
      if (data.secretaryCredentials) {
        // A new society: show its login before moving on (closing the dialog advances).
        setSecretaryCreds(data.secretaryCredentials);
        setCredsModalOpen(true);
      } else {
        setCurrentStep(1);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleStep2Next = async () => {
    if (!societyId) return;
    setLoading(true); setError(null);
    try {
      const towersPayload = towers.map((t) => ({
        name:   t.name,
        floors: t.floors.map((f) => ({ floor_number: f.floor_number, units: f.units })),
      }));
      const data = await api.onboarding.saveStructure(societyId, towersPayload);
      setDoneStats((s) => ({ ...s, units: data.total_units }));
      setCurrentStep(2);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleFinish = async () => {
    if (!societyId) return;
    setLoading(true); setError(null);
    try {
      let importedCount = 0;
      if (residents.length > 0) {
        // The tower name lets the backend find the unit precisely.
        const withTower = residents.map((r) => ({ ...r, tower: towers[r.tower_idx]?.name || "" }));
        const data = await api.onboarding.importResidents(societyId, withTower);
        importedCount = data.imported;
      }
      // Count units from the live structure: on a resumed session step 2 may
      // have been saved earlier and handleStep2Next never ran.
      setDoneStats({ units: countTotalUnits(towers), residents: importedCount });
      setDone(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleResetSecretaryCreds = async () => {
    if (!societyId) return;
    setResetCredsLoading(true);
    try {
      const data = await api.onboarding.resetSecretaryPassword(societyId);
      if (data.secretaryCredentials) {
        setSecretaryCreds(data.secretaryCredentials);
        setCredsModalOpen(true);
      }
    } catch { /* ignore */ } finally {
      setResetCredsLoading(false);
    }
  };

  // ── Render ────────────────────────────────────────────────────────────────

  const isEditing = !!urlSocietyId;

  if (loadingExisting) {
    return (
      <div className="@container/page mx-auto flex w-full max-w-5xl flex-col gap-6">
        <Skeleton className="h-8 w-32" />
        <Skeleton className="h-10 w-72" />
        <Skeleton className="h-8 w-full" />
        <Skeleton className="h-96 w-full rounded-xl" />
      </div>
    );
  }

  return (
    <div className="@container/page mx-auto flex w-full max-w-5xl flex-col gap-6">
      {done ? (
        <SuccessScreen
          society={createdSociety}
          totalUnits={doneStats.units}
          totalResidents={doneStats.residents}
          secretaryCreds={secretaryCreds}
          onResetCreds={handleResetSecretaryCreds}
          resetCredsLoading={resetCredsLoading}
        />
      ) : (
        <>
          <Button variant="ghost" size="sm" className="-mb-2 w-fit text-muted-foreground" onClick={() => navigate("/onboarding")}>
            <ArrowLeft aria-hidden="true" />
            All societies
          </Button>

          <div className="grid gap-2">
            {isEditing && createdSociety && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-muted px-2 py-0.5 font-mono text-xs font-semibold text-foreground/80">{createdSociety.building_id}</span>
                <SocietyTypeBadge type={createdSociety.society_type} />
              </div>
            )}
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              {isEditing ? (createdSociety?.name || "Society") : "Add a society"}
            </h1>
            <p className="max-w-2xl text-sm text-muted-foreground">
              {isEditing
                ? `Picking up at step ${currentStep + 1}: ${ONBOARDING_STEPS[currentStep].toLowerCase()}. Each step is saved before the next.`
                : "Three steps: building details, unit structure, residents. Each one is saved before the next, so you can stop and come back."}
            </p>
          </div>

          <Stepper current={currentStep} />

          <Card className="gap-0 overflow-hidden py-0">
            {currentStep === 0 && (
              <Step1 form={buildingForm} setForm={setBuildingForm} onNext={handleStep1Next} loading={loading} error={error} fieldErrors={step1FieldErrors} />
            )}
            {currentStep === 1 && (
              <Step2 towers={towers} setTowers={setTowers} onBack={() => setCurrentStep(0)} onNext={handleStep2Next} loading={loading} error={error} />
            )}
            {currentStep === 2 && (
              <Step3 societyId={societyId} towers={towers} residents={residents} setResidents={setResidents} onBack={() => setCurrentStep(1)} onFinish={handleFinish} loading={loading} error={error} />
            )}
          </Card>
        </>
      )}

      <SecretaryCredsDialog
        open={credsModalOpen}
        creds={secretaryCreds}
        isReset={done}
        onDone={() => {
          setCredsModalOpen(false);
          if (!done) setCurrentStep(1); // advance only inside the wizard
        }}
      />
    </div>
  );
}
