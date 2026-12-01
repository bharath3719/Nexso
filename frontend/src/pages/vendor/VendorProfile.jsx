/**
 * VendorProfile.jsx
 * ──────────────────
 * The vendor's own record (read-only; Nexso edits it), verification status,
 * change password, sign out. The status wording follows the "Verification
 * status" section of VENDOR_GUIDE in guide/guideContent.js.
 */

import * as React from "react";
import { BadgeCheck, CircleCheck, LoaderCircle, LogOut } from "lucide-react";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Field, FormError } from "@/components/blocks/Field";
import { PageHeader } from "@/components/blocks/PageHeader";
import { ErrorBanner, getErrMsg } from "@/components/shared/ErrorBanner";
import { api } from "@/services/api";

const EMPTY_PW = { currentPassword: "", newPassword: "", confirm: "" };

const VERIFICATION = {
  VERIFICATION_PENDING: {
    label: "Under review",
    pill: "bg-amber-50 text-amber-800 ring-amber-600/20",
    dot: "bg-amber-500",
    text: "Nexso is checking your documents. You can sign in, but jobs generally won't be routed to you yet.",
  },
  APPROVED: {
    label: "Verified",
    pill: "bg-emerald-50 text-emerald-800 ring-emerald-600/20",
    dot: "bg-emerald-500",
    text: "You're verified. Tickets in your trades can be assigned to you.",
  },
  REJECTED: {
    label: "Rejected",
    pill: "bg-rose-50 text-rose-700 ring-rose-600/15",
    dot: "bg-rose-500",
    text: "Verification was declined. Contact Nexso to sort it out.",
  },
  SUSPENDED: {
    label: "Suspended",
    pill: "bg-slate-100 text-slate-600 ring-slate-500/15",
    dot: "bg-slate-400",
    text: "Your account is paused. No new work will reach you until Nexso lifts it.",
  },
};

function VerificationPill({ status }) {
  const v = VERIFICATION[status];
  const label = v ? v.label : String(status || "Unknown").replace(/_/g, " ").toLowerCase();
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap capitalize ring-1 ring-inset",
        v ? v.pill : VERIFICATION.SUSPENDED.pill,
      )}
    >
      <span className={cn("size-1.5 rounded-full", v ? v.dot : VERIFICATION.SUSPENDED.dot)} aria-hidden="true" />
      {label}
    </span>
  );
}

function initials(name) {
  return String(name || "?")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("") || "?";
}

function InfoList({ rows }) {
  return (
    <dl className="divide-y">
      {rows.map(([label, value]) => (
        <div key={label} className="grid gap-1 py-3 first:pt-0 last:pb-0 sm:grid-cols-[11rem_1fr] sm:gap-4">
          <dt className="text-sm text-muted-foreground">{label}</dt>
          <dd className="text-sm font-medium break-words text-foreground">{value || "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

function SectionCard({ title, description, children }) {
  return (
    <Card className="gap-0 py-0">
      <CardHeader className="border-b px-5 py-4 sm:px-6">
        <CardTitle className="text-base">{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent className="px-5 py-5 sm:px-6">{children}</CardContent>
    </Card>
  );
}

function BusinessCard({ v }) {
  const name = v.business_name || v.name;
  const status = VERIFICATION[v.verification_status];

  return (
    <Card className="gap-0 overflow-hidden py-0">
      <div className="flex flex-wrap items-center gap-4 p-5 sm:p-6">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-brand-navy text-base font-semibold text-brand-yellow">
          {initials(name)}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold tracking-tight break-words text-foreground">{name}</h2>
          {v.owner_name && <p className="truncate text-sm text-muted-foreground">{v.owner_name}</p>}
        </div>
        <VerificationPill status={v.verification_status} />
      </div>
      {status && (
        <p className="flex items-start gap-2 border-t bg-muted/40 px-5 py-3 text-sm text-muted-foreground sm:px-6">
          <BadgeCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {status.text}
        </p>
      )}
    </Card>
  );
}

function ChangePasswordForm() {
  const [form,    setForm]    = React.useState(EMPTY_PW);
  const [saving,  setSaving]  = React.useState(false);
  const [success, setSuccess] = React.useState(false);
  const [error,   setError]   = React.useState("");

  const mismatch = Boolean(form.confirm && form.newPassword !== form.confirm);
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSuccess(false);
    if (form.newPassword !== form.confirm) { setError("New passwords do not match."); return; }
    if (form.newPassword.length < 8)       { setError("New password must be at least 8 characters."); return; }

    setSaving(true);
    try {
      await api.auth.changePassword(form.currentPassword, form.newPassword);
      setSuccess(true);
      setForm(EMPTY_PW);
    } catch (err) {
      setError(
        err.code === "current_password_wrong"
          ? "Current password is incorrect."
          : err.code === "password_too_short"
            ? "New password must be at least 8 characters."
            : err.status === 0
              ? "Could not reach the server. Check your connection."
              : "Failed to change password. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="grid max-w-sm gap-4">
      {success && (
        <div role="status" className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          <CircleCheck className="mt-0.5 size-4 shrink-0 text-emerald-600" aria-hidden="true" />
          Password changed successfully.
        </div>
      )}
      <FormError message={error} />
      <Field label="Current password" htmlFor="pw-current" required>
        <Input id="pw-current" type="password" autoComplete="current-password" value={form.currentPassword} onChange={set("currentPassword")} required disabled={saving} />
      </Field>
      <Field label="New password" htmlFor="pw-new" required hint="At least 8 characters.">
        <Input id="pw-new" type="password" autoComplete="new-password" value={form.newPassword} onChange={set("newPassword")} required disabled={saving} />
      </Field>
      <Field label="Confirm new password" htmlFor="pw-confirm" required error={mismatch ? "Passwords do not match." : null}>
        <Input id="pw-confirm" type="password" autoComplete="new-password" value={form.confirm} onChange={set("confirm")} required disabled={saving} aria-invalid={mismatch || undefined} />
      </Field>
      <div>
        <Button type="submit" disabled={saving || mismatch}>
          {saving && <LoaderCircle className="animate-spin" aria-hidden="true" />}
          {saving ? "Saving…" : "Update password"}
        </Button>
      </div>
    </form>
  );
}

function ProfileSkeleton() {
  return Array.from({ length: 3 }, (_, i) => (
    <Card key={i} className="gap-3 p-6">
      <Skeleton className="h-5 w-40" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-2/3" />
    </Card>
  ));
}

export function VendorProfile({ onLogout }) {
  const [profile, setProfile] = React.useState(null);
  const [loading, setLoading] = React.useState(true);
  const [error,   setError]   = React.useState("");
  const [loadKey, setLoadKey] = React.useState(0);

  React.useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    api.vendorPortal.profile()
      .then((data) => { if (!cancelled) setProfile(data); })
      .catch((err) => { if (!cancelled) setError(getErrMsg(err, "Failed to load profile.")); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [loadKey]);

  const v = profile?.vendor;

  return (
    <div className="nx-ui mx-auto flex w-full max-w-3xl flex-col gap-6">
      <PageHeader
        title="My profile"
        description="Your business details as Nexso has them, and your sign-in."
        actions={
          <Button variant="outline" onClick={onLogout}>
            <LogOut aria-hidden="true" />
            Sign out
          </Button>
        }
      />

      <ErrorBanner message={error} onRetry={() => setLoadKey((k) => k + 1)} />

      {loading ? (
        <ProfileSkeleton />
      ) : v ? (
        <>
          <BusinessCard v={v} />

          <SectionCard
            title="Business details"
            description="To change any of these, contact Nexso support."
          >
            <InfoList
              rows={[
                ["Business name",   v.business_name || v.name],
                ["Owner / contact", v.owner_name],
                ["Email",           v.email],
                ["Phone",           v.phone && <span className="tabular-nums">{v.phone}</span>],
                ["WhatsApp",        v.whatsapp_number && <span className="tabular-nums">{v.whatsapp_number}</span>],
                ["GST number",      v.gst && <span className="font-mono">{v.gst}</span>],
                ["Team size",       v.team_size ? `${v.team_size} ${v.team_size === 1 ? "person" : "people"}` : null],
                ["Emergency call-outs", v.emergency_availability ? "Available" : "Not available"],
                ["Sign-in username", profile.username && <span className="font-mono">{profile.username}</span>],
              ]}
            />
          </SectionCard>

          <SectionCard
            title="Trades"
            description="Jobs are routed to you by these categories. If they're wrong or incomplete, ask Nexso to update them."
          >
            {v.categories?.length > 0 ? (
              <ul className="flex flex-wrap gap-2">
                {v.categories.map((cat) => (
                  <li key={cat} className="rounded-full bg-brand-navy/8 px-3 py-1 text-sm font-medium text-brand-navy">
                    {cat}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">No trades on record yet.</p>
            )}
          </SectionCard>

          <SectionCard title="Change password">
            <ChangePasswordForm />
          </SectionCard>
        </>
      ) : null}
    </div>
  );
}
