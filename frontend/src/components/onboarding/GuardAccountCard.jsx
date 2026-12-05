/**
 * GuardAccountCard.jsx: create or update the society's one gate-guard login
 * (guard_accounts, separate from auth_accounts). Used by the wizard's Residents
 * step and by the society detail page.
 */

import * as React from "react";
import { CircleCheck, LoaderCircle, ShieldCheck } from "lucide-react";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Field, FormError } from "@/components/blocks/Field";
import { api } from "@/services/api";

export function GuardAccountCard({ societyId, className }) {
  const [existing, setExisting] = React.useState(null); // { exists, username }
  const [username, setUsername] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [confirm, setConfirm] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState("");
  const [saved, setSaved] = React.useState(false);

  React.useEffect(() => {
    if (!societyId) return undefined;
    let cancelled = false;
    api.onboarding.getGuardAccount(societyId)
      .then((d) => {
        if (cancelled) return;
        setExisting(d);
        if (d.exists && d.username) setUsername(d.username);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [societyId]);

  const touch = (setter) => (e) => { setter(e.target.value); setSaved(false); setError(""); };
  const mismatch = confirm && password !== confirm;

  const save = async (e) => {
    e.preventDefault();
    if (!username.trim()) { setError("Username is required."); return; }
    if (password.length < 6) { setError("Password must be at least 6 characters."); return; }
    if (password !== confirm) { setError("Passwords do not match."); return; }
    setSaving(true);
    setError("");
    setSaved(false);
    try {
      await api.onboarding.setGuardAccount(societyId, { username: username.trim(), password });
      setSaved(true);
      setPassword("");
      setConfirm("");
      setExisting({ exists: true, username: username.trim() });
    } catch (err) {
      setError(err.code === "username_taken" ? "That username is already taken. Choose another." : "Failed to save guard account.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className={cn("@container", className)}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <ShieldCheck className="size-[18px] text-brand-navy" aria-hidden="true" />
          Gate guard login
          {existing?.exists && (
            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-emerald-600/20 ring-inset">
              Set up
            </span>
          )}
        </CardTitle>
        <CardDescription>
          {existing?.exists
            ? <>The guard signs in at <span className="font-mono">/guard</span> as <strong className="font-medium text-foreground">{existing.username}</strong>. Set a new password below if needed.</>
            : <>One login for the security guard at the gate, to check visitor passes at <span className="font-mono">/guard</span>.</>}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={save} className="grid gap-4">
          <div className="grid gap-4 @lg:grid-cols-3">
            <Field label="Username" htmlFor="guard-username">
              <Input id="guard-username" placeholder="e.g. guard_sunrise" autoComplete="off" value={username} onChange={touch(setUsername)} />
            </Field>
            <Field label="Password" htmlFor="guard-password" hint="At least 6 characters.">
              <Input id="guard-password" type="password" autoComplete="new-password" value={password} onChange={touch(setPassword)} />
            </Field>
            <Field label="Confirm password" htmlFor="guard-confirm" error={mismatch ? "Passwords do not match." : undefined}>
              <Input id="guard-confirm" type="password" autoComplete="new-password" value={confirm} onChange={touch(setConfirm)} aria-invalid={!!mismatch} />
            </Field>
          </div>
          <FormError message={error} />
          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="submit"
              variant="outline"
              disabled={saving || !username.trim() || !password || password !== confirm}
            >
              {saving ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <ShieldCheck aria-hidden="true" />}
              {saving ? "Saving…" : existing?.exists ? "Update guard login" : "Create guard login"}
            </Button>
            {saved && (
              <span role="status" className="flex items-center gap-1.5 text-sm text-emerald-700">
                <CircleCheck className="size-4" aria-hidden="true" />
                Saved
              </span>
            )}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
