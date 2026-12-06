/**
 * Onboarding.jsx (Nexso Admin)
 * ─────────────────────────────
 * Every society on the platform as a card: its type, size, contact and how far
 * through the three-step setup it is. A card opens the society; an unfinished
 * one also offers "Continue setup", which resumes the wizard at the next step.
 */

import * as React from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight, Building2, CircleCheck, CircleDashed, House, MapPin, Plus, Search, SearchX, UserRound,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState } from "@/components/blocks/EmptyState";
import { PageHeader } from "@/components/blocks/PageHeader";
import { StatCard } from "@/components/blocks/StatCard";
import { ErrorBanner, getErrMsg } from "@/components/shared/ErrorBanner";
import { SocietyTypeBadge, StepProgress } from "@/components/onboarding/societyParts";
import { api } from "@/services/api";

const FILTERS = [
  { value: "ALL",  label: "All" },
  { value: "OPEN", label: "In setup" },
  { value: "DONE", label: "Onboarded" },
];

const stepOf = (s) => s.onboarding_step || 1;

function SocietyCard({ s, onContinue }) {
  const step = stepOf(s);
  const stats = [
    { label: "Towers",    value: s.num_towers ?? "—" },
    { label: "Units",     value: Number(s.unit_count ?? 0) },
    { label: "Residents", value: Number(s.resident_count ?? 0) },
  ];

  return (
    <Card className="group relative gap-4 p-5 transition-all hover:-translate-y-0.5 hover:border-brand-sky/50 hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-mono text-xs text-muted-foreground">{s.building_id || "—"}</p>
          <h2 className="mt-0.5 truncate text-base font-semibold text-foreground">
            {/* the whole card is the link; Continue sits above it */}
            <Link to={`/onboarding/${s.id}`} className="after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none after:focus-visible:ring-2 after:focus-visible:ring-ring">
              {s.name}
            </Link>
          </h2>
        </div>
        <SocietyTypeBadge type={s.society_type} className="shrink-0" />
      </div>

      {s.address && (
        <p className="-mt-1 flex items-start gap-1.5 text-sm text-muted-foreground">
          <MapPin className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          <span className="line-clamp-2">{s.address}</span>
        </p>
      )}

      <dl className="grid grid-cols-3 divide-x rounded-lg border bg-muted/30">
        {stats.map((x) => (
          <div key={x.label} className="px-3 py-2 text-center">
            <dd className="text-lg font-semibold text-foreground tabular-nums">{x.value}</dd>
            <dt className="text-xs text-muted-foreground">{x.label}</dt>
          </div>
        ))}
      </dl>

      {s.contact_person && (
        <p className="flex items-center gap-1.5 truncate text-sm text-foreground/80">
          <UserRound className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span className="truncate">{s.contact_person}{s.contact_phone ? ` · ${s.contact_phone}` : ""}</span>
        </p>
      )}

      <StepProgress step={step} />

      {step < 3 && (
        <Button
          size="sm"
          className="relative z-10 w-full"
          onClick={() => onContinue(s)}
          aria-label={`Continue setting up ${s.name}`}
        >
          Continue setup
          <ArrowRight aria-hidden="true" />
        </Button>
      )}
    </Card>
  );
}

function CardsSkeleton() {
  return (
    <div className="grid gap-4 @2xl/page:grid-cols-2 @5xl/page:grid-cols-3">
      {Array.from({ length: 3 }, (_, i) => (
        <Card key={i} className="gap-4 p-5">
          <Skeleton className="h-3 w-20" />
          <Skeleton className="h-5 w-48" />
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-2 w-full" />
        </Card>
      ))}
    </div>
  );
}

export function OnboardingPage() {
  const navigate = useNavigate();
  const [societies, setSocieties] = React.useState(null);
  const [error, setError] = React.useState("");
  const [filter, setFilter] = React.useState("ALL");
  const [query, setQuery] = React.useState("");

  const load = React.useCallback(async () => {
    setError("");
    try {
      const data = await api.onboarding.list();
      setSocieties(data.societies || []);
    } catch (err) {
      setError(getErrMsg(err, "Failed to load societies."));
      setSocieties((s) => s ?? []);
    }
  }, []);
  React.useEffect(() => { load(); }, [load]);

  const all = societies || [];
  const loading = societies === null;
  const totalUnits = all.reduce((n, s) => n + Number(s.unit_count || 0), 0);
  const inSetup = all.filter((s) => stepOf(s) < 3).length;

  const q = query.trim().toLowerCase();
  const visible = all
    .filter((s) => filter === "ALL" || (filter === "OPEN" ? stepOf(s) < 3 : stepOf(s) >= 3))
    .filter((s) => !q || [s.name, s.building_id, s.address, s.contact_person].filter(Boolean).join(" ").toLowerCase().includes(q));

  const handleContinue = (s) => navigate(`/onboarding/new?societyId=${s.id}&step=${stepOf(s) + 1}`);

  const counts = { ALL: all.length, OPEN: inSetup, DONE: all.length - inSetup };

  let body;
  if (loading) {
    body = <CardsSkeleton />;
  } else if (all.length === 0) {
    body = (
      <Card className="py-0">
        <EmptyState
          icon={Building2}
          title="No societies yet"
          action={<Button onClick={() => navigate("/onboarding/new")}><Plus aria-hidden="true" /> Add your first society</Button>}
        >
          The setup wizard walks you through building details, the unit structure, and importing residents.
        </EmptyState>
      </Card>
    );
  } else if (visible.length === 0) {
    body = (
      <Card className="py-0">
        <EmptyState icon={SearchX} title={q ? `Nothing matches “${query.trim()}”` : "No societies here"}>
          {q && <Button variant="link" size="sm" className="h-auto p-0" onClick={() => setQuery("")}>Clear search</Button>}
        </EmptyState>
      </Card>
    );
  } else {
    body = (
      <div className="grid gap-4 @2xl/page:grid-cols-2 @5xl/page:grid-cols-3">
        {visible.map((s) => <SocietyCard key={s.id} s={s} onContinue={handleContinue} />)}
      </div>
    );
  }

  return (
    <div className="@container/page mx-auto flex w-full max-w-7xl flex-col gap-6">
      <PageHeader
        title="Onboarding"
        description="Register societies and take each one through setup: building details, unit structure, then residents."
        actions={
          <Button onClick={() => navigate("/onboarding/new")}>
            <Plus aria-hidden="true" />
            Add society
          </Button>
        }
      />

      <ErrorBanner message={error} onRetry={load} />

      <section aria-label="Onboarding at a glance" className="grid grid-cols-2 gap-3 @lg/page:gap-4 @4xl/page:grid-cols-4">
        <StatCard icon={Building2}    tone="navy"    label="Societies"        value={all.length}            loading={loading} />
        <StatCard icon={House}        tone="violet"  label="Units"            value={totalUnits}            loading={loading} />
        <StatCard icon={CircleDashed} tone="amber"   label="Still in setup"   value={inSetup}               loading={loading}
          onClick={inSetup ? () => setFilter("OPEN") : undefined} />
        <StatCard icon={CircleCheck}  tone="emerald" label="Fully onboarded"  value={all.length - inSetup}  loading={loading} />
      </section>

      {!loading && all.length > 0 && (
        <div className="flex flex-col gap-3 @3xl/page:flex-row @3xl/page:items-center @3xl/page:justify-between">
          <Tabs value={filter} onValueChange={setFilter}>
            <TabsList aria-label="Filter societies">
              {FILTERS.map((f) => (
                <TabsTrigger key={f.value} value={f.value} className="group/trigger px-3">
                  {f.label}
                  <span className="rounded-full bg-foreground/8 px-1.5 text-[11px] font-semibold text-muted-foreground tabular-nums group-data-[state=active]/trigger:bg-brand-navy group-data-[state=active]/trigger:text-white">
                    {counts[f.value]}
                  </span>
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
          <div className="relative @3xl/page:w-72">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, building ID, address"
              aria-label="Search societies"
              className="bg-card pl-8"
            />
          </div>
        </div>
      )}

      {body}
    </div>
  );
}
