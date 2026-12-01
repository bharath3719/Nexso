/**
 * ResidentProfile.jsx
 * ────────────────────
 * The resident's household details: contact preference, flat type, family
 * size, vehicles and an emergency contact.
 *
 * Also the first-login gate: with `isFirstSetup`, App.jsx shows only this form
 * until it has been saved once, then `onComplete` lets the resident in.
 */

import * as React from "react";
import { CircleAlert, CircleCheck, LoaderCircle, Plus, Sparkles, Trash2, X } from "lucide-react";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Field } from "@/components/blocks/Field";
import { PageHeader } from "@/components/blocks/PageHeader";
import { SimpleSelect } from "@/components/blocks/SimpleSelect";
import { ErrorBanner, getErrMsg } from "@/components/shared/ErrorBanner";
import { api } from "@/services/api";
import { BHK_OPTIONS, CONTACT_PREFERENCE_OPTIONS } from "@/constants";

const VEHICLE_TYPES = ["Car", "Motorcycle", "Scooter", "Auto", "Other"];
const VEHICLE_OPTIONS = VEHICLE_TYPES.map((t) => ({ value: t, label: t }));
const CONTACT_OPTIONS = CONTACT_PREFERENCE_OPTIONS.map((o) => ({ value: o.key, label: o.text }));
const BHK_SELECT_OPTIONS = [{ value: "", label: "Not specified" }, ...BHK_OPTIONS.map((o) => ({ value: o, label: o }))];

function emptyVehicle() {
  return { type: "Car", number: "" };
}

function emptyEmergency() {
  return { name: "", phone: "", relation: "" };
}

function SectionCard({ title, description, action, children }) {
  return (
    <Card className="gap-0 py-0">
      <CardHeader className="border-b px-5 py-4 sm:px-6">
        <CardTitle className="text-base">{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
        {action && <CardAction>{action}</CardAction>}
      </CardHeader>
      <CardContent className="px-5 py-5 sm:px-6">{children}</CardContent>
    </Card>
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

function ProfileSkeleton({ title }) {
  return (
    <div className="nx-ui mx-auto flex w-full max-w-3xl flex-col gap-6">
      <PageHeader title={title} />
      {Array.from({ length: 3 }, (_, i) => (
        <Card key={i} className="gap-3 p-6">
          <Skeleton className="h-5 w-40" />
          <div className="grid gap-4 sm:grid-cols-2">
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
          </div>
        </Card>
      ))}
    </div>
  );
}

export function ResidentProfile({ isFirstSetup, onComplete }) {
  const [form,    setForm]    = React.useState(null);
  const [saving,  setSaving]  = React.useState(false);
  const [error,   setError]   = React.useState("");
  const [success, setSuccess] = React.useState(false);
  const [profile, setProfile] = React.useState(null);

  const load = React.useCallback(() => {
    setError("");
    api.resident.profile()
      .then(({ profile: p }) => {
        setProfile(p);
        setForm({
          email:             p.email             || "",
          preferred_contact: p.preferred_contact || "WHATSAPP",
          bhk:               p.bhk               || "",
          family_members:    p.family_members     ?? 0,
          vehicles:          (p.vehicles && p.vehicles.length > 0) ? p.vehicles : [],
          emergency_contact: p.emergency_contact  || emptyEmergency(),
        });
      })
      .catch((e) => setError(getErrMsg(e, "Failed to load profile.")));
  }, []);

  React.useEffect(() => { load(); }, [load]);

  const setField = (key, val) => setForm((f) => ({ ...f, [key]: val }));

  // Vehicle list helpers
  const setVehicle    = (idx, key, val) =>
    setField("vehicles", form.vehicles.map((v, i) => i === idx ? { ...v, [key]: val } : v));
  const addVehicle    = () => setField("vehicles", [...form.vehicles, emptyVehicle()]);
  const removeVehicle = (idx) => setField("vehicles", form.vehicles.filter((_, i) => i !== idx));

  const setEmergency = (key, val) =>
    setField("emergency_contact", { ...form.emergency_contact, [key]: val });

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    setSuccess(false);
    try {
      const ec = form.emergency_contact;
      await api.resident.updateProfile({
        email:             form.email             || null,
        preferred_contact: form.preferred_contact || null,
        bhk:               form.bhk               || null,
        family_members:    Number(form.family_members) || 0,
        vehicles:          form.vehicles.filter((v) => v.number.trim()),
        emergency_contact: (ec.name || ec.phone) ? ec : null,
      });
      setSuccess(true);
      if (onComplete) onComplete();
    } catch (e) {
      setError(getErrMsg(e, "Failed to save profile."));
    } finally {
      setSaving(false);
    }
  };

  const title = isFirstSetup ? "Complete your profile" : "My profile";

  if (!form) {
    return error ? (
      <div className="nx-ui mx-auto flex w-full max-w-3xl flex-col gap-6">
        <PageHeader title={title} />
        <ErrorBanner message={error} onRetry={load} />
      </div>
    ) : (
      <ProfileSkeleton title={title} />
    );
  }

  const ec = form.emergency_contact;

  return (
    <div className="nx-ui mx-auto flex w-full max-w-3xl flex-col gap-6">
      <PageHeader
        title={title}
        description={profile?.name ? `${profile.name}'s household details` : "Your household details"}
      />

      {isFirstSetup && (
        <div className="flex gap-3 rounded-xl border border-brand-navy/15 bg-brand-navy/5 p-4 text-sm text-brand-navy">
          <Sparkles className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <p>
            <strong className="font-semibold">Welcome to Nexso.</strong> Before you continue, please fill in your
            household details. You can change them any time from your profile.
          </p>
        </div>
      )}

      {success && !isFirstSetup && (
        <Notice ok onDismiss={() => setSuccess(false)}>Profile saved.</Notice>
      )}

      <ErrorBanner message={error} />

      <form onSubmit={handleSave} className="flex flex-col gap-6">
        <SectionCard title="Contact details">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Email" htmlFor="pf-email">
              <Input
                id="pf-email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={form.email}
                onChange={(e) => setField("email", e.target.value)}
                disabled={saving}
              />
            </Field>
            <Field label="Preferred contact" htmlFor="pf-contact">
              <SimpleSelect
                id="pf-contact"
                value={form.preferred_contact}
                onValueChange={(v) => setField("preferred_contact", v)}
                options={CONTACT_OPTIONS}
                disabled={saving}
              />
            </Field>
          </div>
        </SectionCard>

        <SectionCard title="Household">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Flat type" htmlFor="pf-bhk">
              <SimpleSelect
                id="pf-bhk"
                value={form.bhk}
                onValueChange={(v) => setField("bhk", v)}
                options={BHK_SELECT_OPTIONS}
                disabled={saving}
              />
            </Field>
            <Field label="Family members" htmlFor="pf-family" hint="Everyone living in the flat, including you.">
              <Input
                id="pf-family"
                type="number"
                inputMode="numeric"
                min={0}
                max={20}
                value={form.family_members}
                onChange={(e) => setField("family_members", e.target.value)}
                disabled={saving}
              />
            </Field>
          </div>
        </SectionCard>

        <SectionCard
          title="Vehicles"
          action={
            <Button type="button" variant="outline" size="sm" onClick={addVehicle} disabled={saving}>
              <Plus aria-hidden="true" />
              Add vehicle
            </Button>
          }
        >
          {form.vehicles.length === 0 ? (
            <p className="text-sm text-muted-foreground">No vehicles added.</p>
          ) : (
            <div className="grid gap-3">
              <div className="hidden grid-cols-[10rem_minmax(0,1fr)_2.25rem] gap-3 text-xs font-medium text-muted-foreground sm:grid">
                <span>Type</span>
                <span>Number plate</span>
              </div>
              {form.vehicles.map((v, i) => (
                <div key={i} className="grid grid-cols-[minmax(0,7rem)_minmax(0,1fr)_2.25rem] items-center gap-2 sm:grid-cols-[10rem_minmax(0,1fr)_2.25rem] sm:gap-3">
                  <SimpleSelect
                    value={v.type}
                    onValueChange={(val) => setVehicle(i, "type", val)}
                    options={VEHICLE_OPTIONS}
                    disabled={saving}
                    aria-label={`Vehicle ${i + 1} type`}
                  />
                  <Input
                    placeholder="MH12AB1234"
                    value={v.number}
                    onChange={(e) => setVehicle(i, "number", e.target.value.toUpperCase())}
                    disabled={saving}
                    aria-label={`Vehicle ${i + 1} number plate`}
                    className="font-mono uppercase"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                    onClick={() => removeVehicle(i)}
                    disabled={saving}
                    aria-label={`Remove vehicle ${i + 1}`}
                  >
                    <Trash2 />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </SectionCard>

        <SectionCard title="Emergency contact">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Name" htmlFor="pf-ec-name">
              <Input
                id="pf-ec-name"
                placeholder="Full name"
                value={ec.name}
                onChange={(e) => setEmergency("name", e.target.value)}
                disabled={saving}
              />
            </Field>
            <Field label="Relation" htmlFor="pf-ec-relation">
              <Input
                id="pf-ec-relation"
                placeholder="e.g. Spouse, Parent"
                value={ec.relation}
                onChange={(e) => setEmergency("relation", e.target.value)}
                disabled={saving}
              />
            </Field>
            <Field label="Phone" htmlFor="pf-ec-phone">
              <Input
                id="pf-ec-phone"
                type="tel"
                inputMode="tel"
                placeholder="10-digit mobile number"
                value={ec.phone}
                onChange={(e) => setEmergency("phone", e.target.value)}
                disabled={saving}
              />
            </Field>
          </div>
        </SectionCard>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" disabled={saving} className={cn(isFirstSetup && "min-w-40")}>
            {saving && <LoaderCircle className="animate-spin" />}
            {saving ? "Saving…" : isFirstSetup ? "Save & continue" : "Save changes"}
          </Button>
          {!isFirstSetup && (
            <Button type="button" variant="ghost" onClick={() => { setSuccess(false); load(); }} disabled={saving}>
              Discard changes
            </Button>
          )}
        </div>
      </form>
    </div>
  );
}
