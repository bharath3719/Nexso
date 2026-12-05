/**
 * StructurePreviewModal.jsx: every tower, floor and unit at a glance, with
 * which units have a resident. Clicking an empty unit calls
 * onUnitClick(towerIdx, floorIdx, unitNumber) so the caller can add one there.
 *
 * Speaks the wizard's shape: towers hold plain unit-number strings, and
 * residents carry (tower_idx, unit_number). SocietyDetail flattens its data
 * into the same shape. Mounted only while open.
 */

import * as React from "react";
import { ChevronDown, CircleCheck, House, Plus, TriangleAlert, UserRound } from "lucide-react";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";

export function StructurePreviewModal({ towers, residents, onClose, onUnitClick }) {
  // Keyed by "towerIdx:unit" so the same number in two towers stays separate.
  const residentByUnit = React.useMemo(() => {
    const m = {};
    residents.forEach((r) => { m[`${r.tower_idx}:${r.unit_number}`] = r; });
    return m;
  }, [residents]);
  const filled = (ti, u) => !!residentByUnit[`${ti}:${u}`];

  const totalUnits = towers.reduce((s, t) => s + t.floors.reduce((fs, f) => fs + f.units.length, 0), 0);
  const filledUnits = towers.reduce(
    (sum, t, ti) => sum + t.floors.reduce((fs, f) => fs + f.units.filter((u) => filled(ti, u)).length, 0),
    0,
  );
  const remaining = totalUnits - filledUnits;
  const coverage = totalUnits ? Math.round((filledUnits / totalUnits) * 100) : 0;

  const [open, setOpen] = React.useState(() => towers.map(() => true));
  const toggle = (i) => setOpen((p) => p.map((v, idx) => (idx === i ? !v : v)));

  const stats = [
    { label: "Units",     value: totalUnits,    icon: House },
    { label: "Assigned",  value: filledUnits,   icon: CircleCheck, tone: "text-emerald-600" },
    { label: "Empty",     value: remaining,     icon: remaining ? TriangleAlert : CircleCheck, tone: remaining ? "text-amber-600" : "text-emerald-600" },
    { label: "Towers",    value: towers.length, icon: House },
  ];

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] grid-rows-[auto_minmax(0,1fr)_auto] gap-0 p-0 sm:max-w-3xl">
        <DialogHeader className="gap-4 border-b p-6 pr-12">
          <div>
            <DialogTitle>Structure overview</DialogTitle>
            <DialogDescription>
              {towers.length} {towers.length === 1 ? "tower" : "towers"} · {totalUnits} units. Click an empty unit to add a resident there.
            </DialogDescription>
          </div>
          <dl className="grid grid-cols-4 divide-x rounded-lg border">
            {stats.map((s) => (
              <div key={s.label} className="px-3 py-2">
                <dt className="flex items-center gap-1 text-xs text-muted-foreground">
                  <s.icon className={cn("size-3.5", s.tone)} aria-hidden="true" />
                  {s.label}
                </dt>
                <dd className="text-lg font-semibold text-foreground tabular-nums">{s.value}</dd>
              </div>
            ))}
          </dl>
          <div className="grid gap-1.5">
            <div className="flex justify-between text-xs">
              <span className="font-medium text-foreground/80">Resident coverage</span>
              <span className="text-muted-foreground tabular-nums">{coverage}%</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={coverage} aria-valuemin={0} aria-valuemax={100} aria-label="Resident coverage">
              {/* width is the runtime percentage */}
              <div className="h-full rounded-full bg-emerald-500 transition-[width]" style={{ width: `${coverage}%` }} />
            </div>
          </div>
        </DialogHeader>

        <div className="grid content-start gap-3 overflow-y-auto p-6">
          {towers.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">No towers defined yet.</p>
          ) : towers.map((tower, ti) => {
            const all = tower.floors.flatMap((f) => f.units);
            const done = all.filter((u) => filled(ti, u)).length;
            return (
              <section key={ti} className="overflow-hidden rounded-xl border">
                <button
                  type="button"
                  onClick={() => toggle(ti)}
                  aria-expanded={open[ti]}
                  className="flex w-full items-center gap-3 bg-muted/40 px-4 py-3 text-left transition-colors hover:bg-muted/70"
                >
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand-navy text-xs font-semibold text-brand-yellow">
                    {tower.name.charAt(tower.name.length - 1)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-foreground">{tower.name}</span>
                    <span className="block text-xs text-muted-foreground">
                      {tower.floors.length} {tower.floors.length === 1 ? "floor" : "floors"} · {all.length} units
                    </span>
                  </span>
                  <span className="hidden w-28 sm:block">
                    <span className="block text-right text-xs font-medium text-foreground/80 tabular-nums">{done}/{all.length}</span>
                    <span className="mt-1 block h-1 overflow-hidden rounded-full bg-muted">
                      <span className="block h-full rounded-full bg-brand-navy" style={{ width: `${all.length ? (done / all.length) * 100 : 0}%` }} />
                    </span>
                  </span>
                  <ChevronDown className={cn("size-4 text-muted-foreground transition-transform", open[ti] && "rotate-180")} aria-hidden="true" />
                </button>

                {open[ti] && (
                  <div className="divide-y">
                    {tower.floors.map((floor, fi) => {
                      const floorDone = floor.units.filter((u) => filled(ti, u)).length;
                      return (
                        <div key={fi} className="grid gap-2 px-4 py-3">
                          <p className="text-xs font-medium text-muted-foreground">
                            Floor {floor.floor_number} · {floorDone}/{floor.units.length} assigned
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {floor.units.length === 0 && <span className="text-xs text-muted-foreground">No units</span>}
                            {floor.units.map((u) => {
                              const r = residentByUnit[`${ti}:${u}`];
                              return r ? (
                                <span
                                  key={u}
                                  title={[r.name, r.phone].filter(Boolean).join(" · ")}
                                  className="inline-flex h-8 items-center gap-1 rounded-lg bg-emerald-50 px-2.5 text-sm font-medium text-emerald-800 tabular-nums ring-1 ring-emerald-600/20 ring-inset"
                                >
                                  <UserRound className="size-3.5" aria-hidden="true" />
                                  {u}
                                </span>
                              ) : (
                                <button
                                  key={u}
                                  type="button"
                                  onClick={() => onUnitClick?.(ti, fi, u)}
                                  title={`Add a resident to unit ${u}`}
                                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-dashed px-2.5 text-sm font-medium text-foreground/70 tabular-nums transition-colors hover:border-brand-sky hover:bg-accent hover:text-brand-navy focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                                >
                                  <Plus className="size-3.5" aria-hidden="true" />
                                  {u}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </div>

        <DialogFooter className="items-center border-t px-6 py-4 sm:justify-between">
          <p className="text-sm text-muted-foreground">
            {remaining > 0
              ? <><strong className="font-semibold text-amber-700">{remaining} {remaining === 1 ? "unit" : "units"}</strong> still need a resident</>
              : <span className="text-emerald-700">Every unit has a resident</span>}
          </p>
          <Button variant="outline" onClick={onClose}>Close</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
