/**
 * SecretaryProfile.jsx
 * ─────────────────────
 * Secretary's own profile: society details, payment settings (the society's
 * collection UPI ID, set once and changed rarely), change password, sign out.
 */

import * as React from "react";
import {
  CircleAlert, CircleCheck, CreditCard, LoaderCircle, LogOut, Pencil, X,
} from "lucide-react";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Field, FormError } from "@/components/blocks/Field";
import { PageHeader } from "@/components/blocks/PageHeader";
import { UpiSetupModal } from "@/components/maintenance/UpiSetupModal";
import { api } from "@/services/api";

const EMPTY_PW = { currentPassword: "", newPassword: "", confirm: "" };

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

function Notice({ ok, children, onDismiss }) {
  const Icon = ok ? CircleCheck : CircleAlert;
  return (
    <div
      role={ok ? "status" : "alert"}
      className={cn(
        "flex items-start gap-2 rounded-lg border px-3 py-2 text-sm",
        ok ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-destructive/30 bg-destructive/5 text-destructive",
      )}
    >
      <Icon className={cn("mt-0.5 size-4 shrink-0", ok ? "text-emerald-600" : "text-destructive")} aria-hidden="true" />
      <p className="flex-1">{children}</p>
      {onDismiss && (
        <button type="button" onClick={onDismiss} className="-m-1 rounded p-1 opacity-60 hover:opacity-100" aria-label="Dismiss">
          <X className="size-3.5" />
        </button>
      )}
    </div>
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

export function SecretaryProfile({ onLogout }) {
  const [account, setAccount] = React.useState(null);
  const [loading, setLoading] = React.useState(true);

  // Password change form
  const [pwForm,    setPwForm]    = React.useState(EMPTY_PW);
  const [pwError,   setPwError]   = React.useState("");
  const [pwSuccess, setPwSuccess] = React.useState(false);
  const [pwSaving,  setPwSaving]  = React.useState(false);

  // Payment settings (society-wide, not per-user)
  const [config,    setConfig]    = React.useState(null);
  const [showUpi,   setShowUpi]   = React.useState(false);
  const [upiSaving, setUpiSaving] = React.useState(false);
  const [upiNotice, setUpiNotice] = React.useState(null); // { ok: boolean, text: string }

  React.useEffect(() => {
    let cancelled = false;
    Promise.all([
      api.auth.me().catch(() => null),
      api.secretary.maintenance.getConfig().catch(() => null),
    ])
      .then(([me, cfg]) => {
        if (cancelled) return;
        if (me)  setAccount(me.account);
        if (cfg) setConfig(cfg.config);
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const handleSaveUpi = async (payload) => {
    setUpiSaving(true);
    setUpiNotice(null);
    try {
      const data = await api.secretary.maintenance.updateConfig(payload);
      setConfig((c) => ({ ...c, ...data.config }));
      setShowUpi(false);
      setUpiNotice({
        ok: true,
        text: payload.maintenance_upi_id
          ? "Payment details saved. New bills and reminders will use this UPI ID."
          : "UPI ID removed. Residents can no longer pay online.",
      });
    } catch (err) {
      setUpiNotice({ ok: false, text: err?.data?.message || "Failed to save payment details." });
    } finally {
      setUpiSaving(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setPwError("");
    setPwSuccess(false);

    if (pwForm.newPassword !== pwForm.confirm) { setPwError("New passwords do not match."); return; }
    if (pwForm.newPassword.length < 8)         { setPwError("Password must be at least 8 characters."); return; }

    setPwSaving(true);
    try {
      await api.auth.changePassword(pwForm.currentPassword, pwForm.newPassword);
      setPwSuccess(true);
      setPwForm(EMPTY_PW);
    } catch (err) {
      setPwError(
        err.code === "current_password_wrong"
          ? "Current password is incorrect."
          : err.code === "password_too_short"
            ? "Password must be at least 8 characters."
            : err.status === 0
              ? "Network error. Please try again."
              : "Failed to change password.",
      );
    } finally {
      setPwSaving(false);
    }
  };

  const setPw = (key) => (e) => setPwForm((f) => ({ ...f, [key]: e.target.value }));
  const mismatch = Boolean(pwForm.confirm && pwForm.newPassword !== pwForm.confirm);

  if (loading) {
    return (
      <div className="nx-ui mx-auto flex w-full max-w-3xl flex-col gap-6">
        <PageHeader title="My profile" description="Society details, payment settings and your account." />
        {Array.from({ length: 3 }, (_, i) => (
          <Card key={i} className="gap-3 p-6">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-2/3" />
          </Card>
        ))}
      </div>
    );
  }

  return (
    <div className="nx-ui mx-auto flex w-full max-w-3xl flex-col gap-6">
      <PageHeader
        title="My profile"
        description="Society details, payment settings and your account."
        actions={
          <Button variant="outline" onClick={onLogout}>
            <LogOut aria-hidden="true" />
            Sign out
          </Button>
        }
      />

      <SectionCard title="Society details">
        <InfoList
          rows={[
            ["Society name",  account?.society_name],
            ["Building ID",   account?.building_id],
            ["Address",       account?.address],
            ["Society type",  account?.society_type],
            ["Your username", account?.username],
            ["Last sign-in",  account?.last_login
              ? new Date(account.last_login).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })
              : null],
          ]}
        />
      </SectionCard>

      <SectionCard
        title="Payment settings"
        description="The UPI ID residents' maintenance payments are collected into. It appears on every bill, WhatsApp reminder and pay link."
      >
        <div className="grid gap-4">
          {upiNotice && (
            <Notice ok={upiNotice.ok} onDismiss={() => setUpiNotice(null)}>{upiNotice.text}</Notice>
          )}

          {config?.maintenance_upi_id ? (
            <>
              <InfoList
                rows={[
                  ["Collection UPI ID", <span className="font-mono">{config.maintenance_upi_id}</span>],
                  ["Payee name",        config.maintenance_payee_name || config.name],
                ]}
              />
              <div>
                <Button variant="outline" onClick={() => setShowUpi(true)}>
                  <Pencil aria-hidden="true" />
                  Change UPI ID
                </Button>
              </div>
            </>
          ) : (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
              <p className="text-sm font-semibold text-amber-900">No UPI ID set up yet</p>
              <p className="mt-1 text-sm text-amber-800">
                Until you add one, residents can't pay maintenance online. Bills and reminders go out without a payment option.
              </p>
              <Button className="mt-3" onClick={() => setShowUpi(true)}>
                <CreditCard aria-hidden="true" />
                Set up UPI ID
              </Button>
            </div>
          )}
        </div>
      </SectionCard>

      <SectionCard title="Change password">
        <form onSubmit={handlePasswordChange} className="grid max-w-sm gap-4">
          {pwSuccess && <Notice ok>Password changed successfully.</Notice>}
          <FormError message={pwError} />
          <Field label="Current password" htmlFor="pw-current" required>
            <Input id="pw-current" type="password" autoComplete="current-password" value={pwForm.currentPassword} onChange={setPw("currentPassword")} required disabled={pwSaving} />
          </Field>
          <Field label="New password" htmlFor="pw-new" required hint="At least 8 characters.">
            <Input id="pw-new" type="password" autoComplete="new-password" value={pwForm.newPassword} onChange={setPw("newPassword")} required disabled={pwSaving} />
          </Field>
          <Field label="Confirm new password" htmlFor="pw-confirm" required error={mismatch ? "Passwords do not match." : null}>
            <Input id="pw-confirm" type="password" autoComplete="new-password" value={pwForm.confirm} onChange={setPw("confirm")} required disabled={pwSaving} aria-invalid={mismatch || undefined} />
          </Field>
          <div className="flex gap-2">
            <Button type="submit" disabled={pwSaving || mismatch}>
              {pwSaving && <LoaderCircle className="animate-spin" />}
              {pwSaving ? "Saving…" : "Update password"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              disabled={pwSaving}
              onClick={() => { setPwForm(EMPTY_PW); setPwError(""); setPwSuccess(false); }}
            >
              Clear
            </Button>
          </div>
        </form>
      </SectionCard>

      {showUpi && (
        <UpiSetupModal
          currentUpiId={config?.maintenance_upi_id || ""}
          currentPayeeName={config?.maintenance_payee_name || ""}
          societyName={config?.name || account?.society_name || ""}
          saving={upiSaving}
          onSave={handleSaveUpi}
          onClose={() => setShowUpi(false)}
        />
      )}
    </div>
  );
}
