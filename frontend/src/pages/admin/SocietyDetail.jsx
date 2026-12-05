/**
 * SocietyDetail.jsx (Nexso Admin)
 * ────────────────────────────────
 * One society: who to contact, its towers and every home in them, and the two
 * logins it runs on (secretary, gate guard).
 *
 * Homes show either as the orbitable 3D model (each window a unit, lit when
 * someone lives there) or as a list (tower → floor → unit). In both, residents
 * are added, edited and removed one unit at a time, straight to the API, and
 * the structure preview jumps to any empty unit.
 */

import * as React from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft, ArrowRight, Box, Building2, House, KeyRound, Layers, List, LoaderCircle,
  Mail, MapPin, Pencil, Phone, Plus, ScanEye, Search, Trash2, UserRound, UserRoundPlus, Users, X,
} from "lucide-react";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useConfirm } from "@/components/blocks/ConfirmDialog";
import { EmptyState } from "@/components/blocks/EmptyState";
import { NameAvatar } from "@/components/blocks/NameAvatar";
import { StatCard } from "@/components/blocks/StatCard";
import { Toast, useShowToast } from "@/components/blocks/Toast";
import { ErrorBanner, getErrMsg } from "@/components/shared/ErrorBanner";
import { GuardAccountCard } from "@/components/onboarding/GuardAccountCard";
import { ResidentFormDialog } from "@/components/onboarding/ResidentFormDialog";
import { SecretaryCredsDialog } from "@/components/onboarding/SecretaryCredsDialog";
import { StructurePreviewModal } from "@/components/onboarding/StructurePreviewModal";
import { CONTACT_OPTIONS } from "@/components/onboarding/ResidentFields";
import { SOCIETY_TYPE, TOWER_ACCENTS, onboardingStatus } from "@/components/onboarding/societyParts";
import { Society3DView } from "@/components/society/Society3DView";
import { api } from "@/services/api";

const CONTACT_LABEL = Object.fromEntries(CONTACT_OPTIONS.map((o) => [o.value, o.label]));

// Invitation: PENDING (added) → JOINED (signed in once) → ACTIVE.
const INVITE = {
  PENDING: { label: "Invited", pill: "bg-amber-50 text-amber-800 ring-amber-600/20",       dot: "bg-amber-500" },
  JOINED:  { label: "Joined",  pill: "bg-sky-50 text-sky-800 ring-sky-600/20",             dot: "bg-sky-500" },
  ACTIVE:  { label: "Active",  pill: "bg-emerald-50 text-emerald-800 ring-emerald-600/20", dot: "bg-emerald-500" },
};

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const unitsIn = (t) => (t.floors || []).reduce((n, f) => n + (f.units || []).length, 0);

// ── Residents ───────────────────────────────────────────────────────────────

function TypePill({ type }) {
  const owner = type !== "TENANT";
  return (
    <span className={cn(
      "inline-flex rounded-full px-1.5 py-px text-[11px] font-medium ring-1 ring-inset",
      owner ? "bg-sky-50 text-sky-700 ring-sky-600/20" : "bg-violet-50 text-violet-700 ring-violet-600/20",
    )}
    >
      {owner ? "Owner" : "Tenant"}
    </span>
  );
}

function InviteBadge({ status, className }) {
  const invite = INVITE[status] || INVITE.PENDING;
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset", invite.pill, className)}>
      <span className={cn("size-1.5 rounded-full", invite.dot)} aria-hidden="true" />
      {invite.label}
    </span>
  );
}

/** A resident in the unit sheet (3D view). The list view uses ResidentRow. */
function ResidentItem({ r, onEdit, onDelete }) {
  const meta = [
    r.phone,
    r.email,
    r.preferred_contact && `prefers ${CONTACT_LABEL[r.preferred_contact] || r.preferred_contact}`,
    r.family_members > 0 && plural(r.family_members, "family member"),
  ].filter(Boolean).join(" · ");

  return (
    <li className="flex min-w-0 items-center gap-3 rounded-lg border bg-card px-3 py-2.5">
      <NameAvatar name={r.name} className="size-9 text-xs" />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="truncate text-sm font-medium text-foreground">{r.name}</span>
          <TypePill type={r.resident_type} />
          {r.bhk && <span className="text-[11px] text-muted-foreground">{r.bhk}</span>}
        </div>
        <p className="truncate text-xs text-muted-foreground tabular-nums">{meta || "No contact details"}</p>
      </div>
      <InviteBadge status={r.invitation_status} className="hidden sm:inline-flex" />
      <div className="flex shrink-0">
        <Button variant="ghost" size="icon-sm" className="text-muted-foreground" onClick={() => onEdit(r)} aria-label={`Edit ${r.name}`}>
          <Pencil aria-hidden="true" />
        </Button>
        <Button variant="ghost" size="icon-sm" className="text-muted-foreground hover:text-destructive" onClick={() => onDelete(r)} aria-label={`Remove ${r.name}`}>
          <Trash2 aria-hidden="true" />
        </Button>
      </div>
    </li>
  );
}

/** The unit sheet's body: its residents, and an Add button while a slot is free. */
function UnitPanel({ unit, residents, onAdd, onEdit, onDelete }) {
  const full = ["OWNER", "TENANT"].every((t) => residents.some((r) => r.resident_type === t));
  return (
    // grid-cols-[minmax(0,1fr)]: let long contact lines truncate instead of
    // widening the column past its container
    <div className="grid grid-cols-[minmax(0,1fr)] gap-2">
      <div className="flex items-center gap-2">
        <span className="text-xs text-muted-foreground">{residents.length ? plural(residents.length, "resident") : "Vacant"}</span>
        {!full && (
          <Button variant="ghost" size="xs" className="ml-auto text-brand-navy hover:text-brand-navy" onClick={() => onAdd(unit)}>
            <Plus aria-hidden="true" />
            Add resident
          </Button>
        )}
      </div>
      {residents.length > 0 && (
        <ul className="grid grid-cols-[minmax(0,1fr)] gap-2">
          {residents.map((r) => <ResidentItem key={r.id} r={r} onEdit={(x) => onEdit(unit, x)} onDelete={(x) => onDelete(unit, x)} />)}
        </ul>
      )}
    </div>
  );
}

// ── List view ───────────────────────────────────────────────────────────────
// One tower at a time, every floor open. Each occupied unit is a row of an
// aligned table (unit | resident | contact | status | actions); a floor's
// vacant units share one line of chips beneath it, each one a shortcut to Add.
// Below @3xl the contact and status columns fold into the resident cell.

const OCCUPANCY_FILTERS = [
  { value: "all",      label: "All" },
  { value: "occupied", label: "Occupied" },
  { value: "vacant",   label: "Vacant" },
];

// Shared by the column header and every resident row so the columns line up
// down the whole tower. The unit column sits outside it, at a fixed width.
// Resident and contact are capped so they sit together; the spare width goes
// to the actions column, which pins its buttons to the right edge.
const ROW_COLS = "grid-cols-[minmax(0,1fr)_auto] @3xl/structure:grid-cols-[minmax(0,17rem)_minmax(0,17rem)_6.5rem_minmax(6rem,1fr)]";
const UNIT_COL = "w-12 shrink-0 break-all @md/structure:w-16";

const residentsIn = (t, residentMap) =>
  (t.floors || []).reduce((n, f) => n + (f.units || []).reduce((m, u) => m + (residentMap[u.id]?.length || 0), 0), 0);

function unitMatches(unit, residents, q) {
  if (!q) return true;
  if (String(unit.unit_number).toLowerCase().includes(q)) return true;
  return residents.some((r) => [r.name, r.phone, r.email].some((v) => v && String(v).toLowerCase().includes(q)));
}

function ResidentRow({ r, addLabel, onAdd, onEdit, onDelete }) {
  const invite = INVITE[r.invitation_status] || INVITE.PENDING;
  const pref = r.preferred_contact && `prefers ${CONTACT_LABEL[r.preferred_contact] || r.preferred_contact}`;
  const details = [r.bhk, r.family_members > 0 && plural(r.family_members, "family member")].filter(Boolean).join(" · ");
  const contact = [r.email, pref].filter(Boolean).join(" · ");

  return (
    <div className={cn("grid items-center gap-x-4 py-2.5", ROW_COLS)}>
      <div className="flex min-w-0 items-center gap-3">
        <NameAvatar name={r.name} className="hidden size-8 text-xs @md/structure:flex" />
        <div className="min-w-0">
          <div className="flex min-w-0 items-center gap-1.5">
            <span className="truncate text-sm font-medium text-foreground">{r.name}</span>
            <TypePill type={r.resident_type} />
          </div>
          {/* narrow: the phone and status columns are hidden, so carry them here */}
          <p className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground @3xl/structure:hidden">
            {r.phone && <span className="truncate tabular-nums">{r.phone}</span>}
            <span className={cn("size-1.5 shrink-0 rounded-full", invite.dot)} aria-hidden="true" />
            <span className="shrink-0">{invite.label}</span>
          </p>
          {details && <p className="hidden truncate text-xs text-muted-foreground @3xl/structure:block">{details}</p>}
        </div>
      </div>

      <div className="hidden min-w-0 @3xl/structure:block">
        <p className="truncate text-sm text-foreground/90 tabular-nums">{r.phone || "No phone"}</p>
        {contact && <p className="truncate text-xs text-muted-foreground" title={contact}>{contact}</p>}
      </div>

      <div className="hidden @3xl/structure:block">
        <InviteBadge status={r.invitation_status} />
      </div>

      <div className="flex justify-end">
        {onAdd && (
          <Button variant="ghost" size="icon-sm" className="text-muted-foreground hover:text-brand-navy" onClick={onAdd} aria-label={addLabel} title={addLabel}>
            <UserRoundPlus aria-hidden="true" />
          </Button>
        )}
        <Button variant="ghost" size="icon-sm" className="text-muted-foreground" onClick={onEdit} aria-label={`Edit ${r.name}`} title="Edit">
          <Pencil aria-hidden="true" />
        </Button>
        <Button variant="ghost" size="icon-sm" className="text-muted-foreground hover:text-destructive" onClick={onDelete} aria-label={`Remove ${r.name}`} title="Remove">
          <Trash2 aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}

/** An occupied unit: one row per resident, the unit number spanning them. */
function UnitRow({ unit, residents, actions }) {
  const types = residents.map((r) => r.resident_type);
  // A unit holds one owner and one tenant; offer whichever slot is still free.
  const free = !types.includes("OWNER") ? "owner" : !types.includes("TENANT") ? "tenant" : null;

  return (
    <li id={`unit-${unit.id}`} className="flex gap-3 px-4 transition-colors hover:bg-muted/40 sm:px-6">
      <div className={cn(UNIT_COL, "py-[15px]")}>
        <span className="inline-flex rounded-md bg-brand-navy/8 px-1.5 py-0.5 font-mono text-xs font-semibold text-brand-navy">
          {unit.unit_number}
        </span>
      </div>
      <div className="min-w-0 flex-1 divide-y divide-dashed">
        {residents.map((r, i) => {
          const addHere = i === 0 && free;
          return (
            <ResidentRow
              key={r.id}
              r={r}
              addLabel={addHere ? `Add ${free} to unit ${unit.unit_number}` : undefined}
              onAdd={addHere ? () => actions.onAdd(unit) : undefined}
              onEdit={() => actions.onEdit(unit, r)}
              onDelete={() => actions.onDelete(unit, r)}
            />
          );
        })}
      </div>
    </li>
  );
}

/** A floor's vacant units on one line; each chip opens Add for that unit. */
function VacantRow({ units, onAdd }) {
  return (
    <li className="flex items-center gap-3 px-4 py-2.5 sm:px-6">
      <span className={cn(UNIT_COL, "text-xs font-medium text-muted-foreground")}>Vacant</span>
      <div className="flex min-w-0 flex-1 flex-wrap gap-1.5">
        {units.map((u) => (
          <button
            key={u.id}
            type="button"
            onClick={() => onAdd(u)}
            aria-label={`Add a resident to unit ${u.unit_number}`}
            title={`Add a resident to unit ${u.unit_number}`}
            className="group/chip inline-flex h-7 items-center gap-1 rounded-md border border-dashed border-input bg-card pr-1.5 pl-2 font-mono text-xs font-semibold text-foreground/70 transition-colors hover:border-brand-navy/40 hover:bg-brand-navy/5 hover:text-brand-navy focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            {u.unit_number}
            <Plus className="size-3.5 text-muted-foreground group-hover/chip:text-brand-navy" aria-hidden="true" />
          </button>
        ))}
      </div>
    </li>
  );
}

function FloorSection({ floor, units, residentMap, actions }) {
  const all = floor.units || [];
  const occupied = all.filter((u) => residentMap[u.id]?.length).length;
  const shownOccupied = units.filter((u) => residentMap[u.id]?.length);
  const shownVacant = units.filter((u) => !residentMap[u.id]?.length);
  const headingId = `floor-${floor.id}`;
  return (
    <section aria-labelledby={headingId} className="border-t">
      <header className="flex items-center gap-3 border-b bg-muted/50 px-4 py-1.5 sm:px-6">
        <h3 id={headingId} className="text-xs font-semibold tracking-wide text-foreground/70 uppercase">
          Floor {floor.floor_number}
        </h3>
        <span className="ml-auto flex items-center gap-2 text-xs text-muted-foreground tabular-nums">
          {/* one tick per unit, filled when someone lives there */}
          <span className="hidden gap-0.5 sm:flex" aria-hidden="true">
            {all.map((u) => (
              <span key={u.id} className={cn("h-2.5 w-1.5 rounded-[2px]", residentMap[u.id]?.length ? "bg-brand-navy/70" : "bg-foreground/10")} />
            ))}
          </span>
          {occupied}/{all.length} occupied
        </span>
      </header>
      <ul className="divide-y">
        {shownOccupied.map((u) => <UnitRow key={u.id} unit={u} residents={residentMap[u.id]} actions={actions} />)}
        {shownVacant.length > 0 && <VacantRow units={shownVacant} onAdd={actions.onAdd} />}
      </ul>
    </section>
  );
}

function ListView({ towers, residentMap, actions }) {
  const [towerIdx, setTowerIdx] = React.useState(0);
  const [query, setQuery] = React.useState("");
  const [filter, setFilter] = React.useState("all");
  const tower = towers[towerIdx] || towers[0];

  const q = query.trim().toLowerCase();
  const filtering = Boolean(q) || filter !== "all";
  const occupiedUnit = (u) => (residentMap[u.id]?.length || 0) > 0;
  const passes = (u, f = filter) => {
    if (f === "occupied" && !occupiedUnit(u)) return false;
    if (f === "vacant" && occupiedUnit(u)) return false;
    return unitMatches(u, residentMap[u.id] || [], q);
  };
  const unitsOf = (t) => (t?.floors || []).flatMap((f) => f.units || []);

  const towerUnits = unitsOf(tower);
  const total = towerUnits.length;
  const occupied = towerUnits.filter(occupiedUnit).length;
  const counts = Object.fromEntries(OCCUPANCY_FILTERS.map((f) => [f.value, towerUnits.filter((u) => passes(u, f.value)).length]));
  const floors = (tower?.floors || [])
    .map((f) => ({ floor: f, units: (f.units || []).filter((u) => passes(u)) }))
    .filter((f) => f.units.length > 0);
  const pct = total ? Math.round((occupied / total) * 100) : 0;

  const clear = () => { setQuery(""); setFilter("all"); };

  return (
    <div>
      {/* Towers */}
      <div className="overflow-x-auto">
        <Tabs value={String(towerIdx)} onValueChange={(v) => setTowerIdx(Number(v))}>
          <TabsList variant="underline" aria-label="Towers" className="px-4 pt-3 sm:px-6">
            {towers.map((t, i) => {
              const units = unitsOf(t);
              const taken = units.filter(occupiedUnit).length;
              const matches = units.filter((u) => passes(u)).length;
              return (
                <TabsTrigger
                  key={t.id}
                  value={String(i)}
                  className="gap-2"
                  title={filtering ? `${plural(matches, "matching unit")}` : `${taken} of ${units.length} homes occupied`}
                >
                  {/* accent colour is index-derived */}
                  <span className="size-2 rounded-full" style={{ background: TOWER_ACCENTS[i % TOWER_ACCENTS.length][0] }} aria-hidden="true" />
                  {t.name}
                  <span className={cn(
                    "rounded-full px-1.5 py-px text-[11px] font-medium tabular-nums",
                    filtering && matches > 0 ? "bg-brand-navy text-white" : "bg-muted text-muted-foreground",
                  )}
                  >
                    {filtering ? matches : `${taken}/${units.length}`}
                  </span>
                </TabsTrigger>
              );
            })}
          </TabsList>
        </Tabs>
      </div>

      {/* Occupancy + filters */}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 px-4 py-4 sm:px-6">
        <div className="flex min-w-52 flex-1 items-center gap-3">
          <div className="h-1.5 w-20 shrink-0 overflow-hidden rounded-full bg-muted" aria-hidden="true">
            {/* width is computed */}
            <div className="h-full rounded-full bg-brand-navy" style={{ width: `${pct}%` }} />
          </div>
          <p className="text-sm text-muted-foreground">
            <span className="font-medium text-foreground tabular-nums">{occupied} of {total}</span> homes occupied
            {" · "}{plural(residentsIn(tower || {}, residentMap), "resident")}
          </p>
        </div>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <div className="relative w-full sm:w-60">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Name, phone or unit"
              aria-label="Search units and residents"
              className="pr-8 pl-8"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="absolute top-1/2 right-1.5 flex size-6 -translate-y-1/2 items-center justify-center rounded text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
          <Tabs value={filter} onValueChange={setFilter}>
            <TabsList aria-label="Show units">
              {OCCUPANCY_FILTERS.map((f) => (
                <TabsTrigger key={f.value} value={f.value} className="px-2.5">
                  {f.label}
                  <span className="text-xs font-normal text-muted-foreground tabular-nums">{counts[f.value]}</span>
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        </div>
      </div>

      {/* Units */}
      {!tower || (tower.floors || []).length === 0 ? (
        <p className="border-t p-6 text-center text-sm text-muted-foreground">No floors in {tower?.name || "this tower"}.</p>
      ) : floors.length === 0 ? (
        <EmptyState
          icon={Search}
          title={q ? `Nothing in ${tower.name} matches “${query.trim()}”` : `No ${filter} units in ${tower.name}`}
          action={<Button variant="outline" size="sm" onClick={clear}>Clear filters</Button>}
          className="border-t py-12"
        >
          {q ? "Try a name, phone number or unit number, or check another tower." : "Switch the filter or pick another tower."}
        </EmptyState>
      ) : (
        <>
          <div className="hidden gap-3 px-4 pb-2 text-xs font-medium text-muted-foreground sm:px-6 @3xl/structure:flex">
            <span className={UNIT_COL}>Unit</span>
            <div className={cn("grid flex-1 gap-x-4", ROW_COLS)}>
              <span>Resident</span>
              <span>Contact</span>
              <span>Status</span>
              <span className="sr-only">Actions</span>
            </div>
          </div>
          {floors.map(({ floor, units }) => (
            <FloorSection key={floor.id} floor={floor} units={units} residentMap={residentMap} actions={actions} />
          ))}
        </>
      )}
    </div>
  );
}

// ── Header ──────────────────────────────────────────────────────────────────

function Hero({ society, onContinue }) {
  const type = SOCIETY_TYPE[society.society_type] || SOCIETY_TYPE.APARTMENT;
  const status = onboardingStatus(society.onboarding_step);
  const meta = [
    society.address        && { icon: MapPin,     text: society.address },
    society.contact_person && { icon: UserRound,  text: society.contact_person },
    society.contact_phone  && { icon: Phone,      text: society.contact_phone, href: `tel:${society.contact_phone}` },
    society.contact_email  && { icon: Mail,       text: society.contact_email, href: `mailto:${society.contact_email}` },
  ].filter(Boolean);

  return (
    <section className="relative overflow-hidden rounded-2xl bg-brand-navy px-6 py-7 text-white shadow-sm sm:px-8">
      <div aria-hidden="true" className="pointer-events-none absolute -top-24 -right-16 size-72 rounded-full bg-brand-yellow/20 blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-32 right-40 size-72 rounded-full bg-brand-sky/30 blur-3xl" />
      <div className="relative">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-md bg-white/12 px-2 py-0.5 font-mono font-semibold tracking-wide">{society.building_id}</span>
          <span className="inline-flex items-center gap-1 rounded-full bg-white/12 px-2 py-0.5 font-medium">
            <type.icon className="size-3" aria-hidden="true" />
            {type.label}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-2 py-0.5 font-medium">
            <span className={cn("size-1.5 rounded-full", status.dot)} aria-hidden="true" />
            {status.label}
          </span>
        </div>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">{society.name}</h1>
        {meta.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-white/80">
            {meta.map(({ icon: Icon, text, href }) => (
              <li key={text} className="flex min-w-0 items-center gap-1.5">
                <Icon className="size-3.5 shrink-0 text-brand-sky" aria-hidden="true" />
                {href ? <a href={href} className="truncate hover:underline">{text}</a> : <span className="truncate">{text}</span>}
              </li>
            ))}
          </ul>
        )}
        {!status.done && (
          <Button
            className="mt-5 bg-brand-yellow font-semibold text-brand-navy shadow-none hover:bg-brand-yellow/90"
            onClick={onContinue}
          >
            Continue setup
            <ArrowRight aria-hidden="true" />
          </Button>
        )}
      </div>
    </section>
  );
}

function SecretaryCard({ society, onReset, resetting }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <KeyRound className="size-[18px] text-brand-navy" aria-hidden="true" />
          Secretary login
        </CardTitle>
        <CardDescription>The secretary signs in with the building ID. If the password is lost, generate a new temporary one.</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/40 px-4 py-3">
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">Username</p>
            <p className="truncate font-mono text-sm font-semibold text-foreground">{society.building_id}</p>
          </div>
          <Button variant="outline" onClick={onReset} disabled={resetting}>
            {resetting ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <KeyRound aria-hidden="true" />}
            {resetting ? "Generating…" : "Reset password"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function PageSkeleton() {
  return (
    <div className="@container/page mx-auto flex w-full max-w-7xl flex-col gap-6">
      <Skeleton className="h-8 w-32" />
      <Skeleton className="h-44 w-full rounded-2xl" />
      <div className="grid grid-cols-2 gap-3 @4xl/page:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-28 rounded-xl" />)}
      </div>
      <Skeleton className="h-96 w-full rounded-xl" />
    </div>
  );
}

// ── Page ────────────────────────────────────────────────────────────────────

export function SocietyDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [confirm, confirmDialog] = useConfirm();
  const [toast, showToast] = useShowToast();

  const [society,     setSociety]     = React.useState(null);
  const [towers,      setTowers]      = React.useState([]);
  const [residentMap, setResidentMap] = React.useState({});
  const [loading,     setLoading]     = React.useState(true);
  const [error,       setError]       = React.useState("");

  const [viewMode, setViewMode]       = React.useState("3d");
  const [previewOpen, setPreviewOpen] = React.useState(false);
  const [unitSheet, setUnitSheet]     = React.useState(null);  // { tower, floor, unit } from the 3D model
  const [unitSheetOpen, setUnitSheetOpen] = React.useState(false);
  const [dialog, setDialog]           = React.useState(null);  // { unit, place, resident }
  const [dialogOpen, setDialogOpen]   = React.useState(false);

  const [resetting, setResetting]     = React.useState(false);
  const [resetCreds, setResetCreds]   = React.useState(null);
  const [credsOpen, setCredsOpen]     = React.useState(false);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [detail, residentsData] = await Promise.all([
        api.onboarding.getSociety(id),
        api.onboarding.getResidents(id).catch(() => ({ residents: [] })),
      ]);
      const map = {};
      for (const r of residentsData.residents || []) (map[r.unit_id] ||= []).push(r);
      setSociety(detail.society);
      setTowers(detail.towers || []);
      setResidentMap(map);
    } catch (err) {
      setError(getErrMsg(err, "Couldn't load this society."));
    } finally {
      setLoading(false);
    }
  }, [id]);

  React.useEffect(() => { load(); }, [load]);

  // unit id → { tower, floor, unit }, for labels and click-throughs
  const unitIndex = React.useMemo(() => {
    const m = {};
    towers.forEach((tower) => (tower.floors || []).forEach((floor) => (floor.units || []).forEach((unit) => {
      m[unit.id] = { tower, floor, unit };
    })));
    return m;
  }, [towers]);
  const placeOf = (unit) => {
    const at = unitIndex[unit.id];
    return at ? `${at.tower.name} · Floor ${at.floor.floor_number}` : "";
  };

  // ── Resident actions ──────────────────────────────────────────────────────

  const openAdd = React.useCallback((unit) => {
    setDialog({ unit, resident: null });
    setDialogOpen(true);
  }, []);
  const openEdit = React.useCallback((unit, resident) => {
    setDialog({ unit, resident });
    setDialogOpen(true);
  }, []);

  const onSaved = (resident) => {
    const unitId = dialog.unit.id;
    setResidentMap((prev) => {
      const list = prev[unitId] || [];
      const next = dialog.resident
        ? list.map((r) => (r.id === resident.id ? { ...r, ...resident } : r))
        : [...list, resident];
      return { ...prev, [unitId]: next };
    });
    showToast(dialog.resident ? `${resident.name} updated.` : `${resident.name} added to unit ${dialog.unit.unit_number}.`);
  };

  const removeResident = React.useCallback(async (unit, r) => {
    const ok = await confirm({
      title: `Remove ${r.name}?`,
      description: `They'll be taken off unit ${unit.unit_number} and lose access to the resident portal. This can't be undone.`,
      confirmText: "Remove",
      destructive: true,
    });
    if (!ok) return;
    try {
      await api.onboarding.deleteResident(id, r.id);
      setResidentMap((prev) => ({ ...prev, [unit.id]: (prev[unit.id] || []).filter((x) => x.id !== r.id) }));
      showToast(`${r.name} removed.`);
    } catch (err) {
      showToast(getErrMsg(err, "Couldn't remove the resident."));
    }
  }, [confirm, id, showToast]);

  const actions = React.useMemo(
    () => ({ onAdd: openAdd, onEdit: openEdit, onDelete: removeResident }),
    [openAdd, openEdit, removeResident],
  );

  // A window in the 3D model: straight to Add for an empty home, else the unit sheet.
  const onWindowClick = (tower, floor, unit, intent) => {
    if (intent === "add") { openAdd(unit); return; }
    setUnitSheet({ tower, floor, unit });
    setUnitSheetOpen(true);
  };

  // ── Structure preview ─────────────────────────────────────────────────────

  // StructurePreviewModal speaks the wizard's shape (plain unit numbers,
  // residents keyed by tower_idx); flatten into it, keeping a way back to ids.
  const preview = React.useMemo(() => {
    const unitIdByKey = {};
    const flatResidents = [];
    const flatTowers = towers.map((tower, ti) => ({
      name: tower.name,
      floors: (tower.floors || []).map((floor) => ({
        floor_number: floor.floor_number,
        units: (floor.units || []).map((u) => {
          unitIdByKey[`${ti}:${u.unit_number}`] = u.id;
          for (const r of residentMap[u.id] || []) {
            flatResidents.push({ tower_idx: ti, unit_number: u.unit_number, name: r.name, phone: r.phone });
          }
          return u.unit_number;
        }),
      })),
    }));
    return { towers: flatTowers, residents: flatResidents, unitIdByKey };
  }, [towers, residentMap]);

  const onPreviewUnit = (towerIdx, _floorIdx, unitNumber) => {
    const unitId = preview.unitIdByKey[`${towerIdx}:${unitNumber}`];
    setPreviewOpen(false);
    const at = unitIndex[unitId];
    if (at) openAdd(at.unit);
  };

  // ── Secretary password ────────────────────────────────────────────────────

  const resetSecretary = async () => {
    const ok = await confirm({
      title: "Reset the secretary's password?",
      description: "Their current password stops working at once. You'll get a new temporary password to hand over.",
      confirmText: "Reset password",
    });
    if (!ok) return;
    setResetting(true);
    try {
      const data = await api.onboarding.resetSecretaryPassword(id);
      if (data.secretaryCredentials) { setResetCreds(data.secretaryCredentials); setCredsOpen(true); }
    } catch (err) {
      showToast(getErrMsg(err, "Couldn't reset the password."));
    } finally {
      setResetting(false);
    }
  };

  // ── Render ────────────────────────────────────────────────────────────────

  if (loading && !society) return <PageSkeleton />;

  if (!society) {
    return (
      <div className="@container/page mx-auto flex w-full max-w-7xl flex-col gap-6">
        <Button variant="ghost" size="sm" asChild className="w-fit">
          <Link to="/onboarding"><ArrowLeft aria-hidden="true" /> All societies</Link>
        </Button>
        <ErrorBanner message={error || "Society not found."} onRetry={load} />
      </div>
    );
  }

  const totalUnits = towers.reduce((n, t) => n + unitsIn(t), 0);
  const totalFloors = towers.reduce((n, t) => n + (t.floors || []).length, 0);
  const totalResidents = Object.values(residentMap).reduce((n, list) => n + list.length, 0);
  const occupied = Object.values(residentMap).filter((list) => list.length > 0).length;

  const sheetUnit = unitSheet?.unit;
  const dialogTaken = dialog
    ? (residentMap[dialog.unit.id] || []).filter((r) => r.id !== dialog.resident?.id).map((r) => r.resident_type)
    : [];

  return (
    <div className="@container/page mx-auto flex w-full max-w-7xl flex-col gap-6">
      <Button variant="ghost" size="sm" asChild className="-mb-2 w-fit text-muted-foreground">
        <Link to="/onboarding"><ArrowLeft aria-hidden="true" /> All societies</Link>
      </Button>

      <Hero society={society} onContinue={() => navigate(`/onboarding/new?societyId=${id}&step=${(society.onboarding_step || 1) + 1}`)} />

      <ErrorBanner message={error} onRetry={load} />

      <section aria-label="Society at a glance" className="grid grid-cols-2 gap-3 @lg/page:gap-4 @4xl/page:grid-cols-4">
        <StatCard icon={Building2} tone="navy"    label="Towers"    value={towers.length} />
        <StatCard icon={Layers}    tone="sky"     label="Floors"    value={totalFloors} />
        <StatCard icon={House}     tone="violet"  label="Units"     value={totalUnits} hint={totalUnits ? `${occupied} with residents` : undefined} />
        <StatCard icon={Users}     tone="emerald" label="Residents" value={totalResidents} />
      </section>

      <Card className="@container/structure gap-0 overflow-hidden py-0">
        <CardHeader className="border-b py-5">
          {/* Not CardAction: its fixed second column squeezed the description
              to a word per line on a phone. This row wraps the controls under
              the title once the two no longer fit side by side. */}
          <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
            <div className="grid min-w-56 flex-1 gap-1.5">
              <CardTitle className="text-base">Towers and homes</CardTitle>
              <CardDescription>
                {viewMode === "3d" ? "Each window is a home. Click one to manage who lives there." : "Every unit in a tower, floor by floor. Search or filter to find a home."}
              </CardDescription>
            </div>
            {towers.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <Tabs value={viewMode} onValueChange={setViewMode}>
                  <TabsList aria-label="View">
                    <TabsTrigger value="3d" className="px-3"><Box aria-hidden="true" /> 3D</TabsTrigger>
                    <TabsTrigger value="list" className="px-3"><List aria-hidden="true" /> List</TabsTrigger>
                  </TabsList>
                </Tabs>
                <Button variant="outline" size="sm" onClick={() => setPreviewOpen(true)} title="Every unit at a glance, and which still need a resident">
                  <ScanEye aria-hidden="true" />
                  Preview
                </Button>
              </div>
            )}
          </div>
        </CardHeader>

        {towers.length === 0 ? (
          <EmptyState
            icon={Building2}
            title="No unit structure yet"
            action={
              <Button onClick={() => navigate(`/onboarding/new?societyId=${id}&step=2`)}>
                Set up unit structure
                <ArrowRight aria-hidden="true" />
              </Button>
            }
          >
            Add the towers, floors and units in the setup wizard. Residents are added to units.
          </EmptyState>
        ) : viewMode === "3d" ? (
          <div className="p-4 sm:p-6">
            <Society3DView
              towers={towers}
              societyName={society.name}
              residentMap={residentMap}
              selectedUnitId={unitSheetOpen ? sheetUnit?.id ?? null : null}
              onUnitClick={onWindowClick}
            />
          </div>
        ) : (
          <ListView towers={towers} residentMap={residentMap} actions={actions} />
        )}
      </Card>

      <div className="grid items-start gap-6 @4xl/page:grid-cols-2">
        <SecretaryCard society={society} onReset={resetSecretary} resetting={resetting} />
        <GuardAccountCard societyId={id} />
      </div>

      {/* Unit sheet: an occupied window in the 3D model */}
      <Sheet open={unitSheetOpen} onOpenChange={setUnitSheetOpen}>
        <SheetContent side="right" className="w-full gap-0 sm:max-w-md">
          {unitSheet && (
            <>
              <SheetHeader className="border-b p-6 pr-12">
                <SheetTitle className="text-xl font-semibold tracking-tight">Unit {sheetUnit.unit_number}</SheetTitle>
                <SheetDescription>{unitSheet.tower.name} · Floor {unitSheet.floor.floor_number}</SheetDescription>
              </SheetHeader>
              <div className="flex-1 overflow-y-auto p-6">
                <UnitPanel unit={sheetUnit} residents={residentMap[sheetUnit.id] || []} {...actions} />
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>

      {dialog && (
        <ResidentFormDialog
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          societyId={id}
          unit={dialog.unit}
          place={placeOf(dialog.unit)}
          resident={dialog.resident}
          takenTypes={dialogTaken}
          onSaved={onSaved}
        />
      )}

      {previewOpen && (
        <StructurePreviewModal
          towers={preview.towers}
          residents={preview.residents}
          onClose={() => setPreviewOpen(false)}
          onUnitClick={onPreviewUnit}
        />
      )}

      <SecretaryCredsDialog open={credsOpen} creds={resetCreds} isReset onDone={() => setCredsOpen(false)} />

      {confirmDialog}
      <Toast msg={toast} />
    </div>
  );
}
