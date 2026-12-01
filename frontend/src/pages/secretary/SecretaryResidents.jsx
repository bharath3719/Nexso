/**
 * SecretaryResidents.jsx
 * ───────────────────────
 * Secretary view: add, edit and remove residents for their society, set up
 * their monthly maintenance, and open the building map to fill empty units.
 */

import * as React from "react";
import {
  Building2, LoaderCircle, MoreHorizontal, Pencil, Plus, Search, Trash2, UserRoundPlus, Users,
} from "lucide-react";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Combobox } from "@/components/blocks/Combobox";
import { useConfirm } from "@/components/blocks/ConfirmDialog";
import { EmptyState } from "@/components/blocks/EmptyState";
import { Field, FormError } from "@/components/blocks/Field";
import { PageHeader } from "@/components/blocks/PageHeader";
import { SimpleSelect } from "@/components/blocks/SimpleSelect";
import { StructurePreviewModal } from "@/components/onboarding/StructurePreviewModal";
import { ErrorBanner, getErrMsg } from "@/components/shared/ErrorBanner";
import {
  BILL_RECIPIENT_OPTIONS, CONTACT_PREFERENCE_OPTIONS, MAINTENANCE_DUE_DAY_OPTIONS, RESIDENT_TYPE_OPTIONS,
} from "@/constants";
import { api } from "@/services/api";
import { validateEmail, validatePhone } from "@/utils/validation";

// The shared constants are in Fluent's { key, text } shape.
const toOptions = (opts) => opts.map((o) => ({ value: String(o.key), label: o.text }));
const TYPE_OPTIONS      = toOptions(RESIDENT_TYPE_OPTIONS);
const CONTACT_OPTIONS   = toOptions(CONTACT_PREFERENCE_OPTIONS);
const DUE_DAY_OPTIONS   = toOptions(MAINTENANCE_DUE_DAY_OPTIONS);
const RECIPIENT_OPTIONS = toOptions(BILL_RECIPIENT_OPTIONS);
const CONTACT_LABEL     = Object.fromEntries(CONTACT_OPTIONS.map((o) => [o.value, o.label]));

const emptyForm = () => ({
  name: "", unit_id: null, phone: "", email: "",
  resident_type: "OWNER", preferred_contact: "WHATSAPP",
  bhk: "", family_members: 0, aadhar_number: "",
  // Maintenance
  maintenance_enabled:        false,
  maintenance_amount:         "",
  maintenance_due_day:        null,
  maintenance_bill_recipient: "OWNER",
});

const unitLabel = (r) => (r.tower_name ? `${r.tower_name} · ${r.unit_number || "—"}` : r.unit_number || "—");
const inr = (n) => `₹${Number(n).toLocaleString("en-IN")}`;

function initials(name = "") {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] || "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase() || "?";
}

// ── Small pieces ────────────────────────────────────────────────────────────

function ResidentAvatar({ name }) {
  return (
    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-navy/8 text-xs font-semibold text-brand-navy" aria-hidden="true">
      {initials(name)}
    </span>
  );
}

function TypePill({ type }) {
  const owner = type === "OWNER";
  return (
    <span
      className={cn(
        "inline-flex rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset",
        owner ? "bg-sky-50 text-sky-700 ring-sky-600/20" : "bg-violet-50 text-violet-700 ring-violet-600/20",
      )}
    >
      {owner ? "Owner" : "Tenant"}
    </span>
  );
}

function MaintenanceCell({ r }) {
  if (!r.maintenance_enabled) return <span className="text-sm text-muted-foreground">Off</span>;
  return (
    <span className="inline-flex items-center gap-1.5 text-sm text-foreground/80">
      <span className="size-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
      {r.maintenance_amount ? <span className="tabular-nums">{inr(r.maintenance_amount)}/mo</span> : "On"}
    </span>
  );
}

function RowMenu({ r, onEdit, onDelete }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" className="text-muted-foreground" aria-label={`Actions for ${r.name}`}>
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-40">
        <DropdownMenuItem onSelect={() => onEdit(r)}>
          <Pencil /> Edit
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={() => onDelete(r)}>
          <Trash2 /> Remove
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

// ── Table (wide) and list (narrow) ──────────────────────────────────────────

function ResidentsTable({ residents, onEdit, onDelete }) {
  const head = "text-xs font-medium text-muted-foreground";
  return (
    <Table className="table-fixed">
      <TableHeader>
        <TableRow className="bg-muted/50 hover:bg-muted/50">
          <TableHead className={cn(head, "w-[30%] pl-6")}>Resident</TableHead>
          <TableHead className={head}>Unit</TableHead>
          <TableHead className={cn(head, "w-24")}>Type</TableHead>
          <TableHead className={head}>Phone</TableHead>
          <TableHead className={cn(head, "hidden @4xl/residents:table-cell")}>Contact via</TableHead>
          <TableHead className={head}>Maintenance</TableHead>
          <TableHead className="w-14 pr-4"><span className="sr-only">Actions</span></TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {residents.map((r) => (
          <TableRow key={r.id}>
            <TableCell className="py-3 pl-6">
              <div className="flex items-center gap-3">
                <ResidentAvatar name={r.name} />
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-foreground">{r.name}</p>
                  {r.email && <p className="truncate text-xs text-muted-foreground">{r.email}</p>}
                </div>
              </div>
            </TableCell>
            <TableCell>
              <p className="truncate text-sm text-foreground/80">{unitLabel(r)}</p>
              {r.bhk && <p className="truncate text-xs text-muted-foreground">{r.bhk}</p>}
            </TableCell>
            <TableCell><TypePill type={r.resident_type} /></TableCell>
            <TableCell className="truncate text-sm text-foreground/80 tabular-nums">{r.phone || "—"}</TableCell>
            <TableCell className="hidden truncate text-sm text-muted-foreground @4xl/residents:table-cell">
              {CONTACT_LABEL[r.preferred_contact] || r.preferred_contact || "—"}
            </TableCell>
            <TableCell><MaintenanceCell r={r} /></TableCell>
            <TableCell className="pr-4 text-right"><RowMenu r={r} onEdit={onEdit} onDelete={onDelete} /></TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function ResidentsList({ residents, onEdit, onDelete }) {
  return (
    <ul className="divide-y">
      {residents.map((r) => (
        <li key={r.id} className="flex items-center gap-3 px-4 py-3">
          <ResidentAvatar name={r.name} />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <p className="truncate text-sm font-medium text-foreground">{r.name}</p>
              <TypePill type={r.resident_type} />
            </div>
            <p className="mt-0.5 truncate text-xs text-muted-foreground">
              {unitLabel(r)}{r.phone ? ` · ${r.phone}` : ""}
            </p>
          </div>
          <RowMenu r={r} onEdit={onEdit} onDelete={onDelete} />
        </li>
      ))}
    </ul>
  );
}

function TableSkeleton() {
  return (
    <div className="divide-y">
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i} className="flex items-center gap-3 px-6 py-3.5">
          <Skeleton className="size-9 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-3 w-56 max-w-full" />
          </div>
          <Skeleton className="hidden h-5 w-16 rounded-full @xl/residents:block" />
        </div>
      ))}
    </div>
  );
}

// ── Resident form (add and edit) ────────────────────────────────────────────

function FormSection({ title, description, action, children }) {
  return (
    <section className="grid gap-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="text-sm font-semibold text-foreground">{title}</h3>
          {description && <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function ResidentForm({ form, onChange, units, isEdit, disabled }) {
  const unitGroups = React.useMemo(() => {
    const groups = {};
    units.forEach((u) => {
      const tower = u.tower_name || "Other";
      (groups[tower] ||= []).push(u);
    });
    return Object.keys(groups).sort().map((tower) => ({
      label: tower,
      options: groups[tower].map((u) => ({
        value: u.id,
        label: u.unit_number,
        display: u.tower_name ? `${u.tower_name} · ${u.unit_number}` : u.unit_number,
      })),
    }));
  }, [units]);

  const text = (key) => (e) => onChange(key, e.target.value);

  return (
    <div className="grid gap-6">
      <FormSection title="Resident">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name" htmlFor="res-name" required className={isEdit ? "sm:col-span-2" : undefined}>
            <Input id="res-name" value={form.name} onChange={text("name")} placeholder="Rajesh Kumar" disabled={disabled} autoFocus />
          </Field>
          {!isEdit && (
            <Field label="Unit" htmlFor="res-unit" required>
              <Combobox
                id="res-unit"
                value={form.unit_id}
                onValueChange={(v) => onChange("unit_id", v)}
                groups={unitGroups}
                placeholder="Select unit…"
                searchPlaceholder="Search units"
                emptyText="No unit matches."
                disabled={disabled}
              />
            </Field>
          )}
          <Field label="Phone" htmlFor="res-phone">
            <Input id="res-phone" type="tel" inputMode="tel" value={form.phone} onChange={text("phone")} placeholder="+91 98765 43210" disabled={disabled} />
          </Field>
          <Field label="Email" htmlFor="res-email">
            <Input id="res-email" type="email" value={form.email} onChange={text("email")} placeholder="resident@email.com" disabled={disabled} />
          </Field>
          <Field label="Resident type" htmlFor="res-type">
            <SimpleSelect
              id="res-type"
              value={form.resident_type}
              onValueChange={(v) => onChange("resident_type", v)}
              options={TYPE_OPTIONS}
              disabled={disabled}
            />
          </Field>
          <Field label="Preferred contact" htmlFor="res-contact">
            <SimpleSelect
              id="res-contact"
              value={form.preferred_contact}
              onValueChange={(v) => onChange("preferred_contact", v)}
              options={CONTACT_OPTIONS}
              disabled={disabled}
            />
          </Field>
        </div>
      </FormSection>

      <FormSection title="Home">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="BHK / unit size" htmlFor="res-bhk">
            <Input id="res-bhk" value={form.bhk} onChange={text("bhk")} placeholder="2 BHK" disabled={disabled} />
          </Field>
          <Field label="Family members" htmlFor="res-family">
            <Input
              id="res-family"
              type="number"
              min={0}
              value={String(form.family_members)}
              onChange={(e) => onChange("family_members", Number(e.target.value) || 0)}
              disabled={disabled}
            />
          </Field>
          <Field label="Aadhaar" htmlFor="res-aadhaar" hint="Optional">
            <Input id="res-aadhaar" value={form.aadhar_number} onChange={text("aadhar_number")} placeholder="XXXX XXXX XXXX" disabled={disabled} />
          </Field>
        </div>
      </FormSection>

      <div className="rounded-xl border bg-muted/40 p-4">
        <FormSection
          title={<Label htmlFor="res-maint" className="text-sm font-semibold">Monthly maintenance</Label>}
          description="Turn on to send this resident reminders and track their payments."
          action={
            <Switch
              id="res-maint"
              checked={!!form.maintenance_enabled}
              onCheckedChange={(v) => onChange("maintenance_enabled", v)}
              disabled={disabled}
            />
          }
        >
          {form.maintenance_enabled && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Monthly amount" htmlFor="res-amount">
                <div className="relative">
                  <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground">₹</span>
                  <Input
                    id="res-amount"
                    type="number"
                    min={1}
                    className="pl-7"
                    value={form.maintenance_amount !== "" ? String(form.maintenance_amount) : ""}
                    onChange={(e) => onChange("maintenance_amount", e.target.value === "" ? "" : Number(e.target.value) || "")}
                    placeholder="2500"
                    disabled={disabled}
                  />
                </div>
              </Field>
              <Field label="Due day" htmlFor="res-dueday">
                <SimpleSelect
                  id="res-dueday"
                  value={form.maintenance_due_day == null ? undefined : String(form.maintenance_due_day)}
                  onValueChange={(v) => onChange("maintenance_due_day", Number(v))}
                  options={DUE_DAY_OPTIONS}
                  placeholder="Select day…"
                  disabled={disabled}
                />
              </Field>
              <Field label="Send bill and reminders to" htmlFor="res-recipient" className="sm:col-span-2">
                <SimpleSelect
                  id="res-recipient"
                  value={form.maintenance_bill_recipient ?? "OWNER"}
                  onValueChange={(v) => onChange("maintenance_bill_recipient", v)}
                  options={RECIPIENT_OPTIONS}
                  disabled={disabled}
                />
              </Field>
            </div>
          )}
        </FormSection>
      </div>
    </div>
  );
}

function ResidentDialog({ open, onOpenChange, title, description, submitText, savingText, form, onChange, units, isEdit, saving, formError, onSubmit }) {
  return (
    <Dialog open={open} onOpenChange={(o) => !saving && onOpenChange(o)}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] grid-rows-[auto_minmax(0,1fr)_auto] gap-0 p-0 sm:max-w-2xl">
        <DialogHeader className="border-b p-6 pr-12">
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        <form
          id="resident-form"
          onSubmit={(e) => { e.preventDefault(); onSubmit(); }}
          className="grid gap-4 overflow-y-auto p-6"
        >
          <FormError message={formError} />
          <ResidentForm form={form} onChange={onChange} units={units} isEdit={isEdit} disabled={saving} />
        </form>
        <DialogFooter className="border-t px-6 py-4">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>Cancel</Button>
          <Button type="submit" form="resident-form" disabled={saving}>
            {saving && <LoaderCircle className="animate-spin" />}
            {saving ? savingText : submitText}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Page ────────────────────────────────────────────────────────────────────

export function SecretaryResidents() {
  const [residents, setResidents] = React.useState([]);
  const [units,     setUnits]     = React.useState([]);
  const [search,    setSearch]    = React.useState("");
  const [loading,   setLoading]   = React.useState(true);
  const [error,     setError]     = React.useState("");

  // Dialog state
  const [addOpen,    setAddOpen]    = React.useState(false);
  const [editTarget, setEditTarget] = React.useState(null); // resident obj
  const [editOpen,   setEditOpen]   = React.useState(false);
  const [formData,   setFormData]   = React.useState(emptyForm);
  const [saving,     setSaving]     = React.useState(false);
  const [formError,  setFormError]  = React.useState("");
  const [removing,   setRemoving]   = React.useState(null);
  const [confirm, confirmDialog] = useConfirm();

  // Structure preview
  const [structureOpen,    setStructureOpen]    = React.useState(false);
  const [structureData,    setStructureData]    = React.useState(null);
  const [structureLoading, setStructureLoading] = React.useState(false);

  const searchTimer = React.useRef(null);
  const requestId = React.useRef(0);

  // ── Load ──────────────────────────────────────────────────────────────────

  const loadResidents = React.useCallback(async (q = "") => {
    const id = ++requestId.current;
    setLoading(true);
    setError("");
    try {
      const path = `/api/secretary/residents${q ? `?search=${encodeURIComponent(q)}` : ""}`;
      const data = await api.get(path);
      if (id === requestId.current) setResidents(data.residents || []);
    } catch (err) {
      if (id === requestId.current) setError(getErrMsg(err, "Failed to load residents."));
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, []);

  const loadUnits = React.useCallback(async () => {
    try {
      const data = await api.secretary.units();
      setUnits(data.units || []);
    } catch { /* non-fatal: the unit picker is just empty */ }
  }, []);

  React.useEffect(() => { loadResidents(); loadUnits(); }, [loadResidents, loadUnits]);
  React.useEffect(() => () => clearTimeout(searchTimer.current), []);

  const handleSearch = (val) => {
    setSearch(val);
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => loadResidents(val.trim()), 350);
  };

  // ── Form helpers ──────────────────────────────────────────────────────────

  const updateField = (key, val) => setFormData((f) => ({ ...f, [key]: val }));

  const openAdd = (unitId = null) => {
    setFormData({ ...emptyForm(), unit_id: unitId });
    setFormError("");
    setAddOpen(true);
  };

  const openEdit = (r) => {
    setFormData({
      name:              r.name              || "",
      unit_id:           r.unit_id,
      phone:             r.phone             || "",
      email:             r.email             || "",
      resident_type:     r.resident_type     || "OWNER",
      preferred_contact: r.preferred_contact || "WHATSAPP",
      bhk:               r.bhk               || "",
      family_members:    r.family_members    ?? 0,
      aadhar_number:     r.aadhar_number     || "",
      // Maintenance (comes from LEFT JOIN in the GET /residents response)
      maintenance_enabled:        !!r.maintenance_enabled,
      maintenance_amount:         r.maintenance_amount         ?? "",
      maintenance_due_day:        r.maintenance_due_day        ?? null,
      maintenance_bill_recipient: r.maintenance_bill_recipient ?? "OWNER",
    });
    setFormError("");
    setEditTarget(r);
    setEditOpen(true);
  };

  // ── Structure preview ─────────────────────────────────────────────────────

  const openStructure = async () => {
    setStructureLoading(true);
    try {
      const data = await api.secretary.structure();
      setStructureData(data);
      setStructureOpen(true);
    } catch (err) {
      setError(getErrMsg(err, "Could not load building structure."));
    } finally {
      setStructureLoading(false);
    }
  };

  // Clicking an empty unit in the structure preview opens Add with it chosen.
  // The structure endpoint's unitMap gives an exact lookup, no string matching.
  const handleUnitClick = (towerIdx, _floorIdx, unitNum) => {
    const towerName = structureData?.towers?.[towerIdx]?.name;
    const unitId    = structureData?.unitMap?.[`${towerName}:${unitNum}`] ?? null;
    setStructureOpen(false);
    openAdd(unitId);
  };

  // ── Validation shared by add and edit ─────────────────────────────────────

  function validate({ requireUnit }) {
    if (!formData.name.trim())             return "Name is required.";
    if (requireUnit && !formData.unit_id)  return "Please select a unit.";
    return validatePhone(formData.phone) || validateEmail(formData.email) || "";
  }

  const handleAdd = async () => {
    const err = validate({ requireUnit: true });
    if (err) { setFormError(err); return; }
    setSaving(true);
    setFormError("");
    try {
      const data = await api.secretary.residents.add(formData);
      setResidents((prev) => [data.resident, ...prev]);
      setAddOpen(false);
    } catch (e) {
      setFormError(getErrMsg(e, "Failed to add resident."));
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = async () => {
    const err = validate({ requireUnit: false });
    if (err) { setFormError(err); return; }
    setSaving(true);
    setFormError("");
    try {
      const data = await api.secretary.residents.update(editTarget.id, formData);
      setResidents((prev) => prev.map((r) => (r.id === editTarget.id ? data.resident : r)));
      setEditOpen(false);
    } catch (e) {
      setFormError(getErrMsg(e, "Failed to update."));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (r) => {
    const ok = await confirm({
      title: `Remove ${r.name}?`,
      description: `This removes them from ${unitLabel(r)}. It can't be undone.`,
      confirmText: "Remove resident",
      destructive: true,
    });
    if (!ok) return;
    setRemoving(r.id);
    try {
      await api.secretary.residents.delete(r.id);
      setResidents((prev) => prev.filter((x) => x.id !== r.id));
    } catch (e) {
      setError(getErrMsg(e, "Failed to remove resident."));
    } finally {
      setRemoving(null);
    }
  };

  // ── Render ────────────────────────────────────────────────────────────────

  const q = search.trim();
  const visible = removing ? residents.filter((r) => r.id !== removing) : residents;

  let body;
  if (loading && residents.length === 0) {
    body = <TableSkeleton />;
  } else if (residents.length === 0) {
    body = q
      ? <EmptyState icon={Search} title={`No residents match “${q}”`}>Try a name, unit number or phone.</EmptyState>
      : (
        <EmptyState
          icon={Users}
          title="No residents yet"
          action={<Button onClick={() => openAdd()}><UserRoundPlus aria-hidden="true" /> Add the first resident</Button>}
        >
          Add residents one by one, or open the building map and click an empty unit.
        </EmptyState>
      );
  } else {
    body = (
      <div className={cn("transition-opacity", loading && "opacity-60")}>
        <div className="hidden @2xl/residents:block">
          <ResidentsTable residents={visible} onEdit={openEdit} onDelete={handleDelete} />
        </div>
        <div className="@2xl/residents:hidden">
          <ResidentsList residents={visible} onEdit={openEdit} onDelete={handleDelete} />
        </div>
      </div>
    );
  }

  return (
    <div className="nx-ui @container/page mx-auto flex w-full max-w-7xl flex-col gap-6">
      <PageHeader
        title="Residents"
        description={loading && residents.length === 0
          ? "Everyone living in your society."
          : `${residents.length} resident${residents.length !== 1 ? "s" : ""}${q ? ` matching “${q}”` : ""}`}
        actions={
          <>
            <Button variant="outline" onClick={openStructure} disabled={structureLoading}>
              {structureLoading ? <LoaderCircle className="animate-spin" /> : <Building2 aria-hidden="true" />}
              Building map
            </Button>
            <Button onClick={() => openAdd()}>
              <Plus aria-hidden="true" />
              Add resident
            </Button>
          </>
        }
      />

      <ErrorBanner message={error} onRetry={() => { setError(""); loadResidents(q); }} />

      <Card className="gap-0 overflow-hidden py-0">
        <div className="border-b p-4">
          <div className="relative @3xl/page:max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              type="search"
              value={search}
              onChange={(e) => handleSearch(e.target.value)}
              placeholder="Search by name, unit or phone"
              aria-label="Search residents"
              className="pl-8"
            />
          </div>
        </div>
        <CardContent className="@container/residents px-0">{body}</CardContent>
      </Card>

      <ResidentDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        title="Add resident"
        description="Only the name and unit are required."
        submitText="Add resident"
        savingText="Adding…"
        form={formData}
        onChange={updateField}
        units={units}
        isEdit={false}
        saving={saving}
        formError={formError}
        onSubmit={handleAdd}
      />

      <ResidentDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        title={`Edit ${editTarget?.name || "resident"}`}
        description={editTarget ? unitLabel(editTarget) : undefined}
        submitText="Save changes"
        savingText="Saving…"
        form={formData}
        onChange={updateField}
        units={units}
        isEdit
        saving={saving}
        formError={formError}
        onSubmit={handleEdit}
      />

      {confirmDialog}

      {structureOpen && structureData && (
        <StructurePreviewModal
          towers={structureData.towers}
          residents={structureData.residents}
          onClose={() => setStructureOpen(false)}
          onUnitClick={handleUnitClick}
        />
      )}
    </div>
  );
}
