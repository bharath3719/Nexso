/**
 * ResidentDashboard.jsx
 * ──────────────────────
 * The resident's home: what they owe, their open complaints, active visitor
 * passes and the society's notices, with shortcuts to the common jobs.
 */

import * as React from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  ChevronRight,
  IdCard,
  Megaphone,
  ReceiptIndianRupee,
  Wrench,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { AnnouncementCard } from "@/components/blocks/AnnouncementCard";
import { EmptyState } from "@/components/blocks/EmptyState";
import { StatCard } from "@/components/blocks/StatCard";
import { api } from "@/services/api";
import { formatRupees } from "@/utils/formatDate";

const QUICK_ACTIONS = [
  { label: "Pay maintenance",     description: "See your dues and pay online",       icon: ReceiptIndianRupee, path: "/resident/billing" },
  { label: "Create visitor pass", description: "Send a guest their gate pass",        icon: IdCard,             path: "/resident/visitor-passes" },
  { label: "Raise a complaint",   description: "Plumbing, electrical, lift and more", icon: Wrench,             path: "/resident/complaints" },
  { label: "Announcements",       description: "Notices from your society",          icon: Megaphone,          path: "/resident/announcements" },
];

function greeting(date = new Date()) {
  const h = date.getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

const TODAY_FMT = new Intl.DateTimeFormat("en-IN", { weekday: "long", day: "numeric", month: "long" });

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** "1 bill overdue, 1 to pay and 2 complaints open." */
function homeSummary(s) {
  const parts = [
    s.overdue    && `${plural(s.overdue, "bill")} overdue`,
    s.pending    && (s.overdue ? `${s.pending} to pay` : `${plural(s.pending, "bill")} to pay`),
    s.confirming && `${plural(s.confirming, "payment")} being confirmed`,
    s.openComplaints && `${plural(s.openComplaints, "complaint")} open`,
  ].filter(Boolean);

  if (parts.length === 0) return "You're all set. No dues to pay and no open complaints.";
  const last = parts.pop();
  return `${parts.length ? `${parts.join(", ")} and ` : ""}${last}.`;
}

// ── Hero ────────────────────────────────────────────────────────────────────

function Hero({ firstName, place, summary, loading, owes }) {
  const navigate = useNavigate();

  return (
    <section className="relative overflow-hidden rounded-2xl bg-brand-navy px-6 py-7 text-white shadow-sm sm:px-8">
      <div aria-hidden="true" className="pointer-events-none absolute -top-24 -right-16 size-72 rounded-full bg-brand-yellow/25 blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-32 right-40 size-72 rounded-full bg-brand-sky/30 blur-3xl" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.07] [background-image:radial-gradient(white_1px,transparent_1px)] [background-size:18px_18px]"
      />

      <div className="relative max-w-2xl">
        <p className="text-sm text-white/70">
          {greeting()} · {TODAY_FMT.format(new Date())}
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
          {firstName ? `Welcome, ${firstName}` : "Welcome home"}
        </h1>
        {place && <p className="mt-1 text-sm text-white/70">{place}</p>}

        <div className="mt-3 min-h-6 text-[15px] text-white/85">
          {loading ? <Skeleton className="h-5 w-80 max-w-full bg-white/15" /> : summary}
        </div>

        <div className="mt-6 flex flex-wrap gap-2">
          {owes ? (
            <Button
              className="bg-brand-yellow font-semibold text-brand-navy shadow-none hover:bg-brand-yellow/90"
              onClick={() => navigate("/resident/billing")}
            >
              Pay dues
              <ArrowRight aria-hidden="true" />
            </Button>
          ) : (
            <Button
              className="bg-brand-yellow font-semibold text-brand-navy shadow-none hover:bg-brand-yellow/90"
              onClick={() => navigate("/resident/visitor-passes")}
            >
              <IdCard aria-hidden="true" />
              Create visitor pass
            </Button>
          )}
          <Button
            variant="ghost"
            className="text-white hover:bg-white/10 hover:text-white"
            onClick={() => navigate("/resident/complaints")}
          >
            <Wrench aria-hidden="true" />
            Raise a complaint
          </Button>
        </div>
      </div>
    </section>
  );
}

// ── Notices ─────────────────────────────────────────────────────────────────

function Notices({ announcements, loading }) {
  // Urgent and pinned first; otherwise just the latest few.
  const important = announcements.filter((a) => a.priority === "URGENT" || a.pinned);
  const shown = (important.length ? important : announcements).slice(0, 3);

  return (
    <Card className="gap-0 overflow-hidden py-0 @5xl/page:col-span-2">
      <CardHeader className="border-b py-5">
        <CardTitle className="text-base">{important.length ? "Important notices" : "Latest notices"}</CardTitle>
        <CardDescription>From your society secretary</CardDescription>
        <CardAction>
          <Button variant="ghost" size="sm" asChild className="text-brand-navy hover:text-brand-navy">
            <Link to="/resident/announcements">
              View all
              <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
        </CardAction>
      </CardHeader>

      <CardContent className="p-4 sm:p-5">
        {loading ? (
          <div className="space-y-3">
            {Array.from({ length: 2 }, (_, i) => (
              <div key={i} className="flex gap-4 rounded-xl border p-4">
                <Skeleton className="size-10 rounded-lg" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-48 max-w-full" />
                  <Skeleton className="h-3 w-full" />
                </div>
              </div>
            ))}
          </div>
        ) : shown.length === 0 ? (
          <EmptyState icon={Megaphone} title="No notices yet" className="py-10">
            When your secretary posts one, it shows up here.
          </EmptyState>
        ) : (
          <div className="flex flex-col gap-3">
            {shown.map((a) => <AnnouncementCard key={a.id} ann={a} clamp className="shadow-none" />)}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ── Quick actions ───────────────────────────────────────────────────────────

function QuickActions() {
  const navigate = useNavigate();

  return (
    <Card className="gap-0 py-0">
      <CardHeader className="py-5">
        <CardTitle className="text-base">Quick actions</CardTitle>
      </CardHeader>
      <CardContent className="px-2 pb-2">
        <ul className="flex flex-col">
          {QUICK_ACTIONS.map(({ label, description, icon: Icon, path }) => (
            <li key={label}>
              <button
                type="button"
                onClick={() => navigate(path)}
                className="group flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-navy/8 text-brand-navy transition-colors group-hover:bg-brand-navy group-hover:text-brand-yellow">
                  <Icon className="size-[18px]" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium text-foreground">{label}</span>
                  <span className="block truncate text-xs text-muted-foreground">{description}</span>
                </span>
                <ChevronRight className="size-4 text-muted-foreground/60 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

// ── Page ────────────────────────────────────────────────────────────────────

export function ResidentDashboard({ unitNumber, societyName, residentName }) {
  const navigate = useNavigate();
  const [announcements, setAnnouncements] = React.useState([]);
  const [passes,        setPasses]        = React.useState([]);
  const [dues,          setDues]          = React.useState([]);
  const [complaints,    setComplaints]    = React.useState([]);
  const [loading,       setLoading]       = React.useState(true);

  React.useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [ann, vp, billing, comp] = await Promise.all([
          api.resident.announcements().catch(() => ({ announcements: [] })),
          api.resident.visitorPasses.list({ status: "ACTIVE" }).catch(() => ({ passes: [] })),
          api.resident.maintenance.dues("pending").catch(() => ({ dues: [] })),
          api.resident.complaints.list().catch(() => ({ complaints: [] })),
        ]);
        if (!cancelled) {
          setAnnouncements(ann.announcements || []);
          setPasses(vp.passes || []);
          setDues(billing.dues || []);
          setComplaints(comp.complaints || []);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, []);

  // "pending" dues include PENDING_VERIFICATION: paid by the resident, waiting on
  // the society to confirm. Those are not owed, so they stay out of the total.
  const s = React.useMemo(() => {
    const out = { overdue: 0, pending: 0, confirming: 0, owed: 0, openComplaints: 0 };
    for (const d of dues) {
      if (d.status === "OVERDUE")              { out.overdue += 1; out.owed += Number(d.amount || 0); }
      else if (d.status === "PENDING")         { out.pending += 1; out.owed += Number(d.amount || 0); }
      else if (d.status === "PENDING_VERIFICATION") out.confirming += 1;
    }
    out.openComplaints = complaints.filter((c) => c.status !== "RESOLVED" && c.status !== "CLOSED").length;
    return out;
  }, [dues, complaints]);

  const important = announcements.filter((a) => a.priority === "URGENT" || a.pinned).length;
  const firstName = residentName?.trim().split(/\s+/)[0];
  const place = [societyName, unitNumber ? `Unit ${unitNumber}` : null].filter(Boolean).join(" · ");

  const duesHint = s.overdue
    ? `${plural(s.overdue, "bill")} overdue${s.pending ? `, ${s.pending} to pay` : ""}`
    : s.pending
      ? `${plural(s.pending, "bill")} to pay`
      : s.confirming
        ? `${plural(s.confirming, "payment")} being confirmed`
        : "You're all paid up";

  return (
    <div className="nx-ui @container/page mx-auto flex w-full max-w-7xl flex-col gap-6">
      <Hero firstName={firstName} place={place} summary={homeSummary(s)} loading={loading} owes={s.owed > 0} />

      <section aria-label="Your home at a glance" className="grid grid-cols-2 gap-3 @lg/page:gap-4 @4xl/page:grid-cols-4">
        <StatCard
          icon={ReceiptIndianRupee}
          tone={s.overdue ? "rose" : s.pending ? "amber" : "emerald"}
          label="Dues"
          value={formatRupees(s.owed)}
          hint={duesHint}
          loading={loading}
          onClick={() => navigate("/resident/billing")}
        />
        <StatCard
          icon={Wrench}
          tone="violet"
          label="Open complaints"
          value={s.openComplaints}
          hint={s.openComplaints ? "Being looked into" : "Nothing open"}
          loading={loading}
          onClick={() => navigate("/resident/complaints")}
        />
        <StatCard
          icon={IdCard}
          tone="sky"
          label="Visitor passes"
          value={passes.length}
          hint={passes.length ? "Active right now" : "No active passes"}
          loading={loading}
          onClick={() => navigate("/resident/visitor-passes")}
        />
        <StatCard
          icon={Megaphone}
          tone="navy"
          label="Announcements"
          value={announcements.length}
          hint={important ? `${important} urgent or pinned` : "Nothing urgent"}
          loading={loading}
          onClick={() => navigate("/resident/announcements")}
        />
      </section>

      <div className="grid items-start gap-6 @5xl/page:grid-cols-3">
        <Notices announcements={announcements} loading={loading} />
        <QuickActions />
      </div>
    </div>
  );
}
