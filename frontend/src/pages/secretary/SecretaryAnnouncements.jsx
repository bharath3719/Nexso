/**
 * SecretaryAnnouncements.jsx
 * ───────────────────────────
 * Publish notices to every resident, and delete them. Pinned announcements
 * show first in the resident portal; Urgent ones are highlighted there.
 */

import * as React from "react";
import {
  CalendarDays, FileText, LoaderCircle, Megaphone, Pin, Plus, Siren, Trash2, Wrench,
} from "lucide-react";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useConfirm } from "@/components/blocks/ConfirmDialog";
import { EmptyState } from "@/components/blocks/EmptyState";
import { Field, FormError } from "@/components/blocks/Field";
import { PageHeader } from "@/components/blocks/PageHeader";
import { SimpleSelect } from "@/components/blocks/SimpleSelect";
import { ErrorBanner, getErrMsg } from "@/components/shared/ErrorBanner";
import { api } from "@/services/api";
import { formatDateShort } from "@/utils/formatDate";

const CATEGORIES = {
  GENERAL:     { label: "General",     icon: Megaphone,    tile: "bg-sky-50 text-sky-700" },
  MAINTENANCE: { label: "Maintenance", icon: Wrench,       tile: "bg-amber-50 text-amber-700" },
  NOTICE:      { label: "Notice",      icon: FileText,     tile: "bg-violet-50 text-violet-700" },
  EVENT:       { label: "Event",       icon: CalendarDays, tile: "bg-emerald-50 text-emerald-700" },
  EMERGENCY:   { label: "Emergency",   icon: Siren,        tile: "bg-rose-50 text-rose-700" },
};
const CATEGORY_OPTIONS = Object.entries(CATEGORIES).map(([value, c]) => ({ value, label: c.label }));

const makeEmptyForm = () => ({ title: "", body: "", category: "GENERAL", priority: "NORMAL", pinned: false });

// ── Announcement card ───────────────────────────────────────────────────────

function AnnouncementCard({ ann, onDelete, deleting }) {
  const cat = CATEGORIES[ann.category] || CATEGORIES.GENERAL;
  const Icon = cat.icon;
  const urgent = ann.priority === "URGENT";
  const busy = deleting === ann.id;

  return (
    <Card className={cn("gap-0 p-4 sm:p-5", urgent && "border-rose-200")}>
      <div className="flex gap-4">
        <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-lg", cat.tile)} aria-hidden="true">
          <Icon className="size-5" />
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base leading-snug font-semibold text-foreground">{ann.title}</h3>
                {urgent && (
                  <span className="rounded-full bg-rose-50 px-2 py-0.5 text-xs font-medium text-rose-700 ring-1 ring-rose-600/20 ring-inset">
                    Urgent
                  </span>
                )}
                {ann.pinned && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-brand-navy/5 px-2 py-0.5 text-xs font-medium text-brand-navy">
                    <Pin className="size-3" aria-hidden="true" />
                    Pinned
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {cat.label} · {formatDateShort(ann.created_at)}
              </p>
            </div>
            <Button
              variant="ghost"
              size="icon-sm"
              className="-mt-1 -mr-2 shrink-0 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
              onClick={() => onDelete(ann)}
              disabled={busy}
              aria-label={`Delete ${ann.title}`}
            >
              {busy ? <LoaderCircle className="animate-spin" /> : <Trash2 />}
            </Button>
          </div>

          <p className="mt-2 text-sm leading-relaxed whitespace-pre-line text-foreground/80">{ann.body}</p>
        </div>
      </div>
    </Card>
  );
}

function ListSkeleton() {
  return (
    <div className="flex flex-col gap-3">
      {Array.from({ length: 4 }, (_, i) => (
        <Card key={i} className="flex-row gap-4 p-5">
          <Skeleton className="size-10 rounded-lg" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-56" />
            <Skeleton className="h-3 w-32" />
            <Skeleton className="h-3 w-full" />
          </div>
        </Card>
      ))}
    </div>
  );
}

// ── New announcement dialog ─────────────────────────────────────────────────

function SwitchRow({ id, label, description, checked, onCheckedChange, disabled }) {
  return (
    <div className="flex items-start justify-between gap-4 px-4 py-3">
      <div className="grid gap-1">
        <Label htmlFor={id} className="text-sm font-medium">{label}</Label>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onCheckedChange} disabled={disabled} className="mt-0.5" />
    </div>
  );
}

function NewAnnouncementDialog({ open, onOpenChange, onCreated }) {
  const [form, setForm] = React.useState(makeEmptyForm);
  const [formError, setFormError] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (open) { setForm(makeEmptyForm()); setFormError(""); }
  }, [open]);

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError("");
    if (!form.title.trim()) { setFormError("Title is required."); return; }
    if (!form.body.trim())  { setFormError("Message body is required."); return; }

    setSubmitting(true);
    try {
      const data = await api.announcements.create(form);
      onCreated(data.announcement);
      onOpenChange(false);
    } catch (err) {
      setFormError(getErrMsg(err, "Failed to create announcement."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !submitting && onOpenChange(o)}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>New announcement</DialogTitle>
          <DialogDescription>Every resident sees it in their portal as soon as you publish.</DialogDescription>
        </DialogHeader>

        <form id="new-announcement" onSubmit={handleSubmit} className="grid gap-4">
          <FormError message={formError} />
          <Field label="Title" htmlFor="ann-title" required>
            <Input
              id="ann-title"
              value={form.title}
              onChange={(e) => setForm((s) => ({ ...s, title: e.target.value }))}
              disabled={submitting}
              placeholder="Water supply off on Sunday"
              autoFocus
            />
          </Field>
          <Field label="Message" htmlFor="ann-body" required>
            <Textarea
              id="ann-body"
              value={form.body}
              onChange={(e) => setForm((s) => ({ ...s, body: e.target.value }))}
              disabled={submitting}
              rows={5}
              className="min-h-28"
            />
          </Field>
          <Field label="Category" htmlFor="ann-category">
            <SimpleSelect
              id="ann-category"
              value={form.category}
              onValueChange={(v) => setForm((s) => ({ ...s, category: v }))}
              options={CATEGORY_OPTIONS}
              disabled={submitting}
            />
          </Field>
          <div className="divide-y rounded-lg border">
            <SwitchRow
              id="ann-urgent"
              label="Urgent"
              description="Highlighted in red for residents."
              checked={form.priority === "URGENT"}
              onCheckedChange={(v) => setForm((s) => ({ ...s, priority: v ? "URGENT" : "NORMAL" }))}
              disabled={submitting}
            />
            <SwitchRow
              id="ann-pinned"
              label="Pin to top"
              description="Stays above newer announcements."
              checked={form.pinned}
              onCheckedChange={(v) => setForm((s) => ({ ...s, pinned: !!v }))}
              disabled={submitting}
            />
          </div>
        </form>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>Cancel</Button>
          <Button type="submit" form="new-announcement" disabled={submitting}>
            {submitting && <LoaderCircle className="animate-spin" />}
            {submitting ? "Publishing…" : "Publish"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Page ────────────────────────────────────────────────────────────────────

export function SecretaryAnnouncements() {
  const [announcements, setAnnouncements] = React.useState([]);
  const [loading,  setLoading]  = React.useState(true);
  const [error,    setError]    = React.useState("");
  const [creating, setCreating] = React.useState(false);
  const [deleting, setDeleting] = React.useState(null);
  const [confirm, confirmDialog] = useConfirm();

  const load = React.useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const d = await api.announcements.list();
      setAnnouncements(d.announcements || []);
    } catch (e) {
      setError(getErrMsg(e, "Failed to load announcements."));
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => { load(); }, [load]);

  async function handleDelete(ann) {
    const ok = await confirm({
      title: "Delete announcement?",
      description: `“${ann.title}” will disappear from every resident's portal.`,
      confirmText: "Delete",
      destructive: true,
    });
    if (!ok) return;
    setDeleting(ann.id);
    try {
      await api.announcements.delete(ann.id);
      setAnnouncements((prev) => prev.filter((a) => a.id !== ann.id));
    } catch (err) {
      setError(getErrMsg(err, "Failed to delete announcement."));
    } finally {
      setDeleting(null);
    }
  }

  const newButton = (
    <Button onClick={() => setCreating(true)}>
      <Plus aria-hidden="true" />
      New announcement
    </Button>
  );

  return (
    <div className="nx-ui @container/page mx-auto flex w-full max-w-4xl flex-col gap-6">
      <PageHeader
        title="Announcements"
        description="Notices and updates for every resident."
        actions={newButton}
      />

      <ErrorBanner message={error} onRetry={load} />

      {loading && announcements.length === 0 ? (
        <ListSkeleton />
      ) : announcements.length === 0 ? (
        <Card className="py-0">
          <EmptyState icon={Megaphone} title="No announcements yet" action={newButton}>
            Publish one and every resident will see it.
          </EmptyState>
        </Card>
      ) : (
        <div className="flex flex-col gap-3">
          <p className="text-sm text-muted-foreground tabular-nums">
            {announcements.length} published
          </p>
          {announcements.map((a) => (
            <AnnouncementCard key={a.id} ann={a} onDelete={handleDelete} deleting={deleting} />
          ))}
        </div>
      )}

      <NewAnnouncementDialog
        open={creating}
        onOpenChange={setCreating}
        onCreated={(a) => a && setAnnouncements((prev) => [a, ...prev])}
      />
      {confirmDialog}
    </div>
  );
}
