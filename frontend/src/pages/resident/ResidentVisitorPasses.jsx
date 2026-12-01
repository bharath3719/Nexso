/**
 * ResidentVisitorPasses.jsx
 * ──────────────────────────
 * Digital gate passes for the resident's guests: create, share the pass link,
 * revoke. Passes past their end time are flipped to EXPIRED by the API when
 * this list is read.
 */

import * as React from "react";
import {
  CalendarClock, Car, Check, ClipboardList, Copy, IdCard, LoaderCircle, Mail,
  MessageCircle, Phone, Plus, Share2, Send, Ban,
} from "lucide-react";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useConfirm } from "@/components/blocks/ConfirmDialog";
import { DateTimePicker, nowLocalDateTime } from "@/components/blocks/DatePicker";
import { EmptyState } from "@/components/blocks/EmptyState";
import { Field, FormError } from "@/components/blocks/Field";
import { PageHeader } from "@/components/blocks/PageHeader";
import { ErrorBanner, getErrMsg } from "@/components/shared/ErrorBanner";
import { api } from "@/services/api";
import { formatDateTime } from "@/utils/formatDate";

const PASS_STATUS = {
  ACTIVE:  { label: "Active",  pill: "bg-emerald-50 text-emerald-700 ring-emerald-600/20", dot: "bg-emerald-500" },
  USED:    { label: "Used",    pill: "bg-sky-50 text-sky-700 ring-sky-600/20",             dot: "bg-sky-500" },
  EXPIRED: { label: "Expired", pill: "bg-slate-100 text-slate-600 ring-slate-500/20",      dot: "bg-slate-400" },
  REVOKED: { label: "Revoked", pill: "bg-rose-50 text-rose-700 ring-rose-600/20",          dot: "bg-rose-500" },
};

function StatusPill({ status }) {
  const s = PASS_STATUS[status] || PASS_STATUS.EXPIRED;
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset", s.pill)}>
      <span className={cn("size-1.5 rounded-full", s.dot)} aria-hidden="true" />
      {s.label || status}
    </span>
  );
}

// ── Share dialog ────────────────────────────────────────────────────────────

const SHARE_TARGETS = [
  { key: "whatsapp", label: "WhatsApp",  icon: MessageCircle, tile: "bg-emerald-50 text-emerald-700" },
  { key: "gmail",    label: "Gmail",     icon: Mail,          tile: "bg-rose-50 text-rose-700" },
  { key: "email",    label: "Email app", icon: Send,          tile: "bg-sky-50 text-sky-700" },
];

function passUrlFor(pass) {
  return `${window.location.origin}/pass/${pass.pass_code}`;
}

function ShareDialog({ pass, open, onOpenChange }) {
  const [copied, setCopied] = React.useState(false);
  const timer = React.useRef(null);
  React.useEffect(() => () => clearTimeout(timer.current), []);
  React.useEffect(() => { if (open) setCopied(false); }, [open]);

  if (!pass) return null;

  const passUrl = passUrlFor(pass);
  const message =
    `Hi ${pass.visitor_name}, your visitor pass is ready!\n\n` +
    `🔐 Pass Code: ${pass.pass_code}\n` +
    `📅 Valid: ${formatDateTime(pass.valid_from)} → ${formatDateTime(pass.valid_until)}\n` +
    (pass.purpose ? `📝 Purpose: ${pass.purpose}\n` : "") +
    `\nView your pass here:\n${passUrl}`;

  const copyLink = async () => {
    await navigator.clipboard.writeText(passUrl).catch(() => {});
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 2000);
  };

  const share = (key) => {
    const subject = encodeURIComponent("Your Visitor Pass");
    const body = encodeURIComponent(message);
    if (key === "whatsapp") window.open(`https://wa.me/?text=${body}`, "_blank");
    else if (key === "gmail") window.open(`https://mail.google.com/mail/?view=cm&su=${subject}&body=${body}`, "_blank");
    else if (key === "email") window.open(`mailto:?subject=${subject}&body=${body}`, "_blank");
    else if (key === "more" && navigator.share) navigator.share({ title: "Visitor Pass", text: message, url: passUrl }).catch(() => {});
  };

  const targets = navigator.share
    ? [...SHARE_TARGETS, { key: "more", label: "More options", icon: Share2, tile: "bg-slate-100 text-slate-700" }]
    : SHARE_TARGETS;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Share visitor pass</DialogTitle>
          <DialogDescription>
            Send this link to {pass.visitor_name}. It opens their pass with the code to show at the gate.
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center gap-2 rounded-lg border bg-muted/40 p-1.5 pl-3">
          <span className="min-w-0 flex-1 truncate font-mono text-xs text-foreground/80">{passUrl}</span>
          <Button size="sm" variant={copied ? "secondary" : "outline"} onClick={copyLink} className="shrink-0">
            {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
            {copied ? "Copied" : "Copy link"}
          </Button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {targets.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => share(t.key)}
              className="flex items-center gap-3 rounded-lg border bg-card px-3 py-2.5 text-left text-sm font-medium text-foreground shadow-xs transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-md", t.tile)} aria-hidden="true">
                <t.icon className="size-4" />
              </span>
              {t.label}
            </button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ── Pass card ───────────────────────────────────────────────────────────────

function MetaRow({ icon: Icon, children }) {
  return (
    <li className="flex min-w-0 items-start gap-2">
      <Icon className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
      <span className="min-w-0 break-words">{children}</span>
    </li>
  );
}

function PassCard({ pass, onShare, onRevoke, revoking }) {
  const isActive = pass.status === "ACTIVE";
  const busy = revoking === pass.id;

  return (
    <Card className={cn("gap-0 p-4 sm:p-5", !isActive && "bg-card/70")}>
      <div className="flex items-start justify-between gap-3">
        <h3 className={cn("min-w-0 text-base font-semibold break-words", isActive ? "text-foreground" : "text-foreground/70")}>
          {pass.visitor_name}
        </h3>
        <StatusPill status={pass.status} />
      </div>

      <ul className="mt-2 grid gap-1.5 text-sm text-foreground/80">
        <MetaRow icon={CalendarClock}>
          {formatDateTime(pass.valid_from)} → {formatDateTime(pass.valid_until)}
        </MetaRow>
        {pass.visitor_phone && <MetaRow icon={Phone}>{pass.visitor_phone}</MetaRow>}
        {pass.purpose && <MetaRow icon={ClipboardList}>{pass.purpose}</MetaRow>}
        {pass.vehicle && <MetaRow icon={Car}>{pass.vehicle}</MetaRow>}
      </ul>

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t pt-4">
        <span
          className={cn(
            "rounded-md border border-dashed px-2.5 py-1 font-mono text-sm font-semibold tracking-widest",
            isActive ? "border-brand-navy/40 bg-brand-navy/5 text-brand-navy" : "text-muted-foreground line-through decoration-1",
          )}
          aria-label={`Pass code ${pass.pass_code}`}
        >
          {pass.pass_code}
        </span>
        {isActive && (
          <div className="ml-auto flex gap-2">
            <Button
              variant="ghost"
              size="sm"
              className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
              onClick={() => onRevoke(pass)}
              disabled={busy}
            >
              {busy ? <LoaderCircle className="animate-spin" /> : <Ban aria-hidden="true" />}
              Revoke
            </Button>
            <Button variant="outline" size="sm" onClick={() => onShare(pass)}>
              <Share2 aria-hidden="true" />
              Share
            </Button>
          </div>
        )}
      </div>
    </Card>
  );
}

function ListSkeleton() {
  return (
    <div className="grid gap-4 @3xl/page:grid-cols-2">
      {Array.from({ length: 4 }, (_, i) => (
        <Card key={i} className="gap-3 p-5">
          <div className="flex justify-between">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-5 w-16 rounded-full" />
          </div>
          <Skeleton className="h-3 w-64 max-w-full" />
          <Skeleton className="h-3 w-32" />
          <Skeleton className="mt-2 h-7 w-36 rounded-md" />
        </Card>
      ))}
    </div>
  );
}

function Section({ title, count, children }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-sm font-semibold text-muted-foreground">
        {title} <span className="font-normal tabular-nums">({count})</span>
      </h2>
      <div className="grid items-start gap-4 @3xl/page:grid-cols-2">{children}</div>
    </section>
  );
}

// ── New pass dialog ─────────────────────────────────────────────────────────

const DEFAULT_FORM = {
  visitor_name: "", visitor_phone: "", purpose: "", vehicle: "",
  valid_from: "", valid_until: "",
};

function NewPassDialog({ open, onOpenChange, onCreated }) {
  const [form, setForm] = React.useState(DEFAULT_FORM);
  const [formError, setFormError] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (open) { setForm(DEFAULT_FORM); setFormError(""); }
  }, [open]);

  const text = (key) => (e) => setForm((s) => ({ ...s, [key]: e.target.value }));

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError("");
    if (!form.visitor_name.trim()) { setFormError("Visitor name is required."); return; }
    if (!form.valid_from || !form.valid_until) { setFormError("Validity dates are required."); return; }
    if (new Date(form.valid_until) <= new Date(form.valid_from)) {
      setFormError("End date must be after start date."); return;
    }

    setSubmitting(true);
    try {
      await api.resident.visitorPasses.create({
        ...form,
        valid_from: new Date(form.valid_from).toISOString(),
        valid_until: new Date(form.valid_until).toISOString(),
      });
      onOpenChange(false);
      onCreated();
    } catch (err) {
      setFormError(getErrMsg(err, "Failed to create pass."));
    } finally {
      setSubmitting(false);
    }
  }

  const now = nowLocalDateTime();

  return (
    <Dialog open={open} onOpenChange={(o) => !submitting && onOpenChange(o)}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] grid-rows-[auto_minmax(0,1fr)_auto] gap-0 p-0 sm:max-w-lg">
        <DialogHeader className="border-b p-6 pr-12">
          <DialogTitle>New visitor pass</DialogTitle>
          <DialogDescription>Your guest gets a code to show at the gate. It works only between the times you set.</DialogDescription>
        </DialogHeader>

        <form id="new-pass" onSubmit={handleSubmit} className="grid content-start gap-4 overflow-y-auto p-6 sm:grid-cols-2">
          <FormError message={formError} className="sm:col-span-2" />
          <Field label="Visitor name" htmlFor="vp-name" required className="sm:col-span-2">
            <Input id="vp-name" value={form.visitor_name} onChange={text("visitor_name")} disabled={submitting} placeholder="Full name" autoFocus />
          </Field>
          <Field label="Phone" htmlFor="vp-phone">
            <Input id="vp-phone" type="tel" inputMode="tel" value={form.visitor_phone} onChange={text("visitor_phone")} disabled={submitting} placeholder="+91 98765 43210" />
          </Field>
          <Field label="Vehicle number" htmlFor="vp-vehicle">
            <Input id="vp-vehicle" value={form.vehicle} onChange={text("vehicle")} disabled={submitting} placeholder="KA01AB1234" />
          </Field>
          <Field label="Purpose of visit" htmlFor="vp-purpose" className="sm:col-span-2">
            <Input id="vp-purpose" value={form.purpose} onChange={text("purpose")} disabled={submitting} placeholder="Family visit, delivery, repair…" />
          </Field>
          <Field label="Valid from" htmlFor="vp-from" required className="sm:col-span-2">
            <DateTimePicker
              id="vp-from"
              value={form.valid_from}
              onChange={(v) => setForm((s) => ({ ...s, valid_from: v }))}
              min={now}
              defaultTime="10:00"
              disabled={submitting}
            />
          </Field>
          <Field label="Valid until" htmlFor="vp-until" required className="sm:col-span-2">
            <DateTimePicker
              id="vp-until"
              value={form.valid_until}
              onChange={(v) => setForm((s) => ({ ...s, valid_until: v }))}
              min={form.valid_from || now}
              defaultTime="20:00"
              disabled={submitting}
            />
          </Field>
        </form>

        <DialogFooter className="border-t px-6 py-4">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>Cancel</Button>
          <Button type="submit" form="new-pass" disabled={submitting}>
            {submitting && <LoaderCircle className="animate-spin" />}
            {submitting ? "Creating…" : "Create pass"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Page ────────────────────────────────────────────────────────────────────

export function ResidentVisitorPasses() {
  const [passes, setPasses] = React.useState([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");
  const [creating, setCreating] = React.useState(false);
  const [revoking, setRevoking] = React.useState(null);
  const [sharePass, setSharePass] = React.useState(null);
  const [shareOpen, setShareOpen] = React.useState(false);
  const [confirm, confirmDialog] = useConfirm();

  const load = React.useCallback(() => {
    setLoading(true);
    api.resident.visitorPasses.list()
      .then((d) => { setPasses(d.passes || []); setError(""); })
      .catch((e) => setError(getErrMsg(e, "Failed to load passes.")))
      .finally(() => setLoading(false));
  }, []);

  React.useEffect(() => { load(); }, [load]);

  async function handleRevoke(pass) {
    const ok = await confirm({
      title: `Revoke ${pass.visitor_name}'s pass?`,
      description: "The pass code stops working at the gate. This can't be undone.",
      confirmText: "Revoke pass",
      destructive: true,
    });
    if (!ok) return;
    setRevoking(pass.id);
    try {
      await api.resident.visitorPasses.revoke(pass.id);
      load();
    } catch (err) {
      setError(getErrMsg(err, "Failed to revoke pass."));
    } finally {
      setRevoking(null);
    }
  }

  const openShare = (pass) => { setSharePass(pass); setShareOpen(true); };

  const active = passes.filter((p) => p.status === "ACTIVE");
  const past = passes.filter((p) => p.status !== "ACTIVE");

  const newButton = (
    <Button onClick={() => setCreating(true)}>
      <Plus aria-hidden="true" />
      New pass
    </Button>
  );

  return (
    <div className="nx-ui @container/page mx-auto flex w-full max-w-7xl flex-col gap-6">
      <PageHeader
        title="Visitor passes"
        description="Create a digital gate pass for a guest and send it to them."
        actions={newButton}
      />

      <ErrorBanner message={error} onRetry={load} />

      {loading && passes.length === 0 ? (
        <ListSkeleton />
      ) : passes.length === 0 ? (
        !error && (
          <Card className="py-0">
            <EmptyState icon={IdCard} title="No visitor passes yet" action={newButton}>
              Expecting someone? Create a pass and share it with them before they arrive.
            </EmptyState>
          </Card>
        )
      ) : (
        <>
          {active.length > 0 ? (
            <Section title="Active" count={active.length}>
              {active.map((p) => (
                <PassCard key={p.id} pass={p} onShare={openShare} onRevoke={handleRevoke} revoking={revoking} />
              ))}
            </Section>
          ) : (
            <Card className="py-0">
              <EmptyState icon={IdCard} title="No active passes" className="py-10">
                Older passes are listed below.
              </EmptyState>
            </Card>
          )}
          {past.length > 0 && (
            <Section title="Past" count={past.length}>
              {past.map((p) => (
                <PassCard key={p.id} pass={p} onShare={openShare} onRevoke={handleRevoke} revoking={revoking} />
              ))}
            </Section>
          )}
        </>
      )}

      <NewPassDialog open={creating} onOpenChange={setCreating} onCreated={load} />
      <ShareDialog pass={sharePass} open={shareOpen} onOpenChange={setShareOpen} />
      {confirmDialog}
    </div>
  );
}
