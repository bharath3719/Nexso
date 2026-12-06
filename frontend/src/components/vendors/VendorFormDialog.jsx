/**
 * VendorFormDialog.jsx: add a vendor, or edit one (pass `vendor`).
 *
 * Adding can also mint a portal login (username + temporary password). When it
 * does, the dialog stays open on a confirmation that repeats the username, so
 * it can be handed over before closing. Every new vendor starts at
 * VERIFICATION_PENDING; editing keeps whatever status the vendor has.
 */

import * as React from "react";
import { Check, CircleCheck, Copy, Eye, EyeOff, LoaderCircle } from "lucide-react";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Field, FormError } from "@/components/blocks/Field";
import { SwitchRow } from "@/components/blocks/SwitchRow";
import { VENDOR_CATEGORY_LIST } from "@/constants";
import { api } from "@/services/api";
import { validateEmail, validatePhone, validateWhatsApp } from "@/utils/validation";

const EMPTY = {
  name: "", business_name: "", owner_name: "", phone: "", email: "", gst: "",
  whatsapp_number: "", categories: [], team_size: "", emergency_availability: false, active: true,
  createLogin: false, username: "", password: "",
};

const str = (v) => v ?? "";

function formFrom(v) {
  if (!v) return EMPTY;
  return {
    ...EMPTY,
    name:                   str(v.name),
    business_name:          str(v.business_name),
    owner_name:             str(v.owner_name),
    phone:                  str(v.phone),
    email:                  str(v.email),
    gst:                    str(v.gst),
    whatsapp_number:        str(v.whatsapp_number),
    team_size:              v.team_size != null ? String(v.team_size) : "",
    categories:             Array.isArray(v.categories) ? [...v.categories] : [],
    emergency_availability: !!v.emergency_availability,
    active:                 v.active !== false,
  };
}

function payloadFrom(form) {
  return {
    name:                   form.name.trim(),
    business_name:          form.business_name || null,
    owner_name:             form.owner_name || null,
    phone:                  form.phone || null,
    email:                  form.email || null,
    gst:                    form.gst || null,
    whatsapp_number:        form.whatsapp_number || null,
    categories:             form.categories,
    team_size:              form.team_size ? Number(form.team_size) : null,
    emergency_availability: !!form.emergency_availability,
    active:                 !!form.active,
  };
}

const CREATE_ERRORS = {
  username_taken:                  "That username is already taken. Choose another.",
  username_required_with_password: "Please enter a username.",
  password_required_with_username: "Please enter a password.",
  password_too_short:              "Password must be at least 6 characters.",
};

/** Trades as toggle chips: the whole list is short enough to show at once. */
function TradePicker({ value, onChange }) {
  const toggle = (t) => onChange(value.includes(t) ? value.filter((x) => x !== t) : [...value, t]);
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label="Trades">
      {VENDOR_CATEGORY_LIST.map((t) => {
        const on = value.includes(t);
        return (
          <button
            key={t}
            type="button"
            aria-pressed={on}
            onClick={() => toggle(t)}
            className={cn(
              "inline-flex h-8 items-center gap-1 rounded-full border px-3 text-xs font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
              on
                ? "border-brand-navy bg-brand-navy text-white"
                : "border-border bg-card text-foreground/80 hover:border-brand-sky/60 hover:bg-accent",
            )}
          >
            {on && <Check className="size-3.5" aria-hidden="true" />}
            {t}
          </button>
        );
      })}
    </div>
  );
}

function PasswordInput({ id, value, onChange, ...props }) {
  const [shown, setShown] = React.useState(false);
  return (
    <div className="relative">
      <Input id={id} type={shown ? "text" : "password"} value={value} onChange={onChange} className="pr-10" {...props} />
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        onClick={() => setShown((s) => !s)}
        aria-label={shown ? "Hide password" : "Show password"}
        className="absolute top-1/2 right-1 -translate-y-1/2 text-muted-foreground"
      >
        {shown ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
      </Button>
    </div>
  );
}

function CreatedView({ username, onDone }) {
  const [copied, setCopied] = React.useState(false);
  const copy = () => {
    navigator.clipboard?.writeText(username).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }).catch(() => {});
  };
  return (
    <>
      <div className="grid gap-4 p-6">
        <div className="flex items-start gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          <CircleCheck className="mt-0.5 size-4 shrink-0 text-emerald-600" aria-hidden="true" />
          <p>
            Vendor added with a portal login. Share the username and the password you set. They'll be asked to change the
            password the first time they sign in, at the same portal address.
          </p>
        </div>
        <div className="flex items-center justify-between gap-3 rounded-lg border bg-muted/40 px-4 py-3">
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">Username</p>
            <p className="truncate font-mono text-sm font-semibold text-foreground">{username}</p>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={copy}>
            {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
            {copied ? "Copied" : "Copy"}
          </Button>
        </div>
      </div>
      <DialogFooter className="border-t px-6 py-4">
        <Button onClick={onDone}>Done</Button>
      </DialogFooter>
    </>
  );
}

/**
 * @param {object|null} vendor  null = add a new vendor
 * @param {(vendor) => void} onSaved  the saved row from the API
 */
export function VendorFormDialog({ open, onOpenChange, vendor = null, onSaved }) {
  const editing = !!vendor;
  const [form, setForm] = React.useState(EMPTY);
  const [errors, setErrors] = React.useState({});
  const [formError, setFormError] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [createdLogin, setCreatedLogin] = React.useState(null);

  React.useEffect(() => {
    if (!open) return;
    setForm(formFrom(vendor));
    setErrors({});
    setFormError("");
    setCreatedLogin(null);
  }, [open, vendor]);

  const set = (key) => (e) => {
    const v = e?.target ? e.target.value : e;
    setForm((f) => ({ ...f, [key]: v }));
    setErrors((x) => ({ ...x, [key]: undefined }));
  };

  const submit = async (e) => {
    e.preventDefault();
    const next = {};
    if (!form.name.trim()) next.name = "Vendor name is required.";
    const phoneErr = validatePhone(form.phone);           if (phoneErr) next.phone = phoneErr;
    const emailErr = validateEmail(form.email);           if (emailErr) next.email = emailErr;
    const waErr    = validateWhatsApp(form.whatsapp_number); if (waErr) next.whatsapp_number = waErr;
    if (!editing && form.createLogin) {
      if (!form.username.trim()) next.username = "Username is required for a portal login.";
      if (!form.password) next.password = "Password is required for a portal login.";
      else if (form.password.length < 6) next.password = "Password must be at least 6 characters.";
    }
    setErrors(next);
    if (Object.keys(next).length) return;

    setSaving(true);
    setFormError("");
    try {
      if (editing) {
        const data = await api.vendors.update(vendor.id, {
          ...payloadFrom(form),
          // PUT replaces the row; carry the fields this form doesn't edit.
          code: vendor.code ?? null,
          verification_status: vendor.verification_status || null,
        });
        onSaved?.(data.vendor);
        onOpenChange(false);
      } else {
        const data = await api.vendors.create({
          ...payloadFrom(form),
          ...(form.createLogin ? { username: form.username.trim(), password: form.password } : {}),
        });
        onSaved?.(data.vendor);
        if (data.vendorCredentials) setCreatedLogin(data.vendorCredentials);
        else onOpenChange(false);
      }
    } catch (err) {
      setFormError(CREATE_ERRORS[err.code] || err.message || "Save failed.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!saving) onOpenChange(o); }}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] grid-rows-[auto_minmax(0,1fr)_auto] gap-0 p-0 sm:max-w-2xl">
        <DialogHeader className="border-b p-6 pr-12">
          <DialogTitle>{createdLogin ? "Vendor added" : editing ? `Edit ${vendor.name}` : "Add vendor"}</DialogTitle>
          {!createdLogin && (
            <DialogDescription>
              {editing
                ? "Contact details, trades and availability. Verification is changed from the Verification tab."
                : "New vendors start as Awaiting verification. Approve them once their documents check out."}
            </DialogDescription>
          )}
        </DialogHeader>

        {createdLogin ? (
          <CreatedView username={createdLogin.username} onDone={() => onOpenChange(false)} />
        ) : (
          <>
            <form id="vendor-form" onSubmit={submit} noValidate className="grid content-start gap-6 overflow-y-auto p-6">
              <section className="grid gap-4 sm:grid-cols-2">
                <Field label="Vendor name" htmlFor="vf-name" required error={errors.name}>
                  <Input id="vf-name" value={form.name} onChange={set("name")} aria-invalid={!!errors.name} autoFocus />
                </Field>
                <Field label="Business name" htmlFor="vf-business">
                  <Input id="vf-business" value={form.business_name} onChange={set("business_name")} />
                </Field>
                <Field label="Owner name" htmlFor="vf-owner">
                  <Input id="vf-owner" value={form.owner_name} onChange={set("owner_name")} />
                </Field>
                <Field label="Phone" htmlFor="vf-phone" error={errors.phone}>
                  <Input id="vf-phone" type="tel" inputMode="tel" value={form.phone} onChange={set("phone")} aria-invalid={!!errors.phone} />
                </Field>
                <Field label="Email" htmlFor="vf-email" error={errors.email}>
                  <Input id="vf-email" type="email" placeholder="vendor@example.com" value={form.email} onChange={set("email")} aria-invalid={!!errors.email} />
                </Field>
                <Field label="WhatsApp number" htmlFor="vf-wa" error={errors.whatsapp_number} hint="Ticket notifications are sent here.">
                  <Input id="vf-wa" type="tel" inputMode="tel" value={form.whatsapp_number} onChange={set("whatsapp_number")} aria-invalid={!!errors.whatsapp_number} />
                </Field>
                <Field label="GST" htmlFor="vf-gst">
                  <Input id="vf-gst" placeholder="22AAAAA0000A1Z5" value={form.gst} onChange={set("gst")} />
                </Field>
                <Field label="Team size" htmlFor="vf-team">
                  <Input id="vf-team" type="number" min="1" inputMode="numeric" value={form.team_size} onChange={set("team_size")} />
                </Field>
              </section>

              <Field label="Trades" hint="Tickets are routed by trade, so pick every one they cover.">
                <TradePicker value={form.categories} onChange={set("categories")} />
              </Field>

              <div className="divide-y rounded-lg border">
                <SwitchRow
                  id="vf-emergency"
                  label="Emergency availability"
                  description="Takes urgent call-outs."
                  checked={form.emergency_availability}
                  onCheckedChange={set("emergency_availability")}
                />
                <SwitchRow
                  id="vf-active"
                  label="Active"
                  description="Inactive vendors are left out of the assign list."
                  checked={form.active}
                  onCheckedChange={set("active")}
                />
                {!editing && (
                  <SwitchRow
                    id="vf-login"
                    label="Create a portal login"
                    description="Lets the vendor see and update their jobs. They change the password on first sign-in."
                    checked={form.createLogin}
                    onCheckedChange={(c) => setForm((f) => ({ ...f, createLogin: c, username: "", password: "" }))}
                  />
                )}
              </div>

              {!editing && form.createLogin && (
                <section className="grid gap-4 rounded-lg bg-muted/50 p-4 sm:grid-cols-2">
                  <Field label="Username" htmlFor="vf-username" required error={errors.username}>
                    <Input id="vf-username" placeholder="e.g. plumber1" autoComplete="off" value={form.username} onChange={set("username")} aria-invalid={!!errors.username} />
                  </Field>
                  <Field label="Temporary password" htmlFor="vf-password" required error={errors.password} hint={errors.password ? undefined : "At least 6 characters."}>
                    <PasswordInput id="vf-password" autoComplete="new-password" value={form.password} onChange={set("password")} aria-invalid={!!errors.password} />
                  </Field>
                </section>
              )}

              <FormError message={formError} />
            </form>

            <DialogFooter className="border-t px-6 py-4">
              <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>Cancel</Button>
              <Button type="submit" form="vendor-form" disabled={saving}>
                {saving && <LoaderCircle className="animate-spin" aria-hidden="true" />}
                {saving ? "Saving…" : editing ? "Save changes" : "Add vendor"}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
