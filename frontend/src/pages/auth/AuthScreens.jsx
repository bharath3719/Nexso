/**
 * AuthScreens.jsx
 * ────────────────
 * The sign-in screens App.jsx shows before there is a session, and the forced
 * password change after a first sign-in with a temporary password. App.jsx
 * owns the API calls and the session; these screens only collect input.
 *
 * Which screen shows follows the URL (App.jsx): `/admin…` → admin, `/vendor…`
 * → vendor, anything else → resident / secretary. The guard portal at `/guard`
 * has its own sign-in (pages/guard/GuardLogin.jsx) on the same AuthLayout.
 */

import * as React from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Eye, EyeOff, LoaderCircle } from "lucide-react";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Field, FormError } from "@/components/blocks/Field";
import { ADMIN_ASIDE, AuthLayout, RESIDENT_ASIDE, VENDOR_ASIDE } from "./AuthLayout.jsx";

const MIN_PASSWORD = 8; // backend: password_too_short below this

// ── Pieces ──────────────────────────────────────────────────────────────────

/** Password input with a show / hide toggle. */
export function PasswordInput({ id, className, ...props }) {
  const [visible, setVisible] = React.useState(false);
  return (
    <div className="relative">
      <Input id={id} type={visible ? "text" : "password"} className={cn("h-10 pr-10", className)} {...props} />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? "Hide password" : "Show password"}
        aria-controls={id}
        className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-md text-muted-foreground outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        {visible ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
      </button>
    </div>
  );
}

export function SubmitButton({ loading, loadingText, children, disabled }) {
  return (
    <Button type="submit" size="lg" className="w-full" disabled={loading || disabled}>
      {loading && <LoaderCircle className="animate-spin" aria-hidden="true" />}
      {loading ? loadingText : children}
    </Button>
  );
}

const linkClass = "font-medium text-brand-navy underline-offset-4 hover:underline focus-visible:underline focus-visible:outline-none";

function BackToMainSignIn() {
  return (
    <Link to="/" className={`inline-flex items-center gap-1.5 ${linkClass}`}>
      <ArrowLeft className="size-3.5" aria-hidden="true" />
      Resident or secretary sign-in
    </Link>
  );
}

/** Username + password, shared by the secretary tab and the vendor / admin screens. */
function PasswordFields({ idPrefix, form, setForm, loading, usernamePlaceholder }) {
  const set = (k) => (e) => setForm((s) => ({ ...s, [k]: e.target.value }));
  return (
    <>
      <Field label="Username" htmlFor={`${idPrefix}-username`}>
        <Input
          id={`${idPrefix}-username`}
          className="h-10"
          placeholder={usernamePlaceholder}
          value={form.username}
          onChange={set("username")}
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          required
          disabled={loading}
        />
      </Field>
      <Field label="Password" htmlFor={`${idPrefix}-password`}>
        <PasswordInput
          id={`${idPrefix}-password`}
          value={form.password}
          onChange={set("password")}
          autoComplete="current-password"
          required
          disabled={loading}
        />
      </Field>
    </>
  );
}

// ── Vendor / admin ──────────────────────────────────────────────────────────

function PasswordSignIn({ onLogin, error, loading, idPrefix, title, subtitle, aside, usernamePlaceholder }) {
  const [form, setForm] = React.useState({ username: "", password: "" });
  const submit = (e) => { e.preventDefault(); onLogin(form); };

  return (
    <AuthLayout title={title} subtitle={subtitle} aside={aside} footer={<BackToMainSignIn />}>
      <FormError message={error} className="mb-5" />
      <form onSubmit={submit} className="grid gap-5">
        <PasswordFields idPrefix={idPrefix} form={form} setForm={setForm} loading={loading} usernamePlaceholder={usernamePlaceholder} />
        <SubmitButton loading={loading} loadingText="Signing in…">Sign in</SubmitButton>
      </form>
    </AuthLayout>
  );
}

export function VendorSignIn(props) {
  return (
    <PasswordSignIn
      {...props}
      idPrefix="vendor"
      title="Vendor sign-in"
      subtitle="Sign in to see and update the jobs assigned to you."
      aside={VENDOR_ASIDE}
    />
  );
}

export function AdminSignIn(props) {
  return (
    <PasswordSignIn
      {...props}
      idPrefix="admin"
      title="Nexso admin"
      subtitle="For authorised Nexso staff only."
      aside={ADMIN_ASIDE}
    />
  );
}

// ── Resident (OTP) / secretary (password) ───────────────────────────────────

export function ResidentSecretarySignIn({ onLogin, onOtpLogin, onClearError, error, loading }) {
  const [tab, setTab]         = React.useState("resident"); // "resident" | "secretary"
  const [otpStep, setOtpStep] = React.useState("phone");    // "phone" | "otp"
  const [phone, setPhone]     = React.useState("");
  const [otp, setOtp]         = React.useState("");
  const [devOtp, setDevOtp]   = React.useState("");
  const [resent, setResent]   = React.useState(false);
  const [secForm, setSecForm] = React.useState({ username: "", password: "" });

  const backToPhone = () => { setOtpStep("phone"); setOtp(""); setDevOtp(""); setResent(false); };

  const switchTab = (t) => {
    setTab(t);
    onClearError?.();
    backToPhone();
  };

  const requestOtp = async () => {
    const result = await onOtpLogin({ step: "request", phone });
    if (result?.otp) setDevOtp(result.otp);
    return result;
  };

  const handlePhoneSubmit = async (e) => {
    e.preventDefault();
    if (await requestOtp()) setOtpStep("otp");
  };

  const handleResend = async () => {
    setOtp("");
    if (await requestOtp()) setResent(true);
  };

  const handleOtpSubmit = (e) => {
    e.preventDefault();
    onOtpLogin({ step: "verify", phone, otp });
  };

  const handleSecSubmit = (e) => {
    e.preventDefault();
    onLogin(secForm);
  };

  const subtitle = tab === "secretary"
    ? "Sign in with the secretary login Nexso gave your society."
    : otpStep === "phone"
      ? "Residents sign in with a one-time code sent on WhatsApp."
      : <>We sent a 6-digit code on WhatsApp to <span className="font-medium text-foreground">{phone}</span>.</>;

  return (
    <AuthLayout
      title="Sign in to Nexso"
      subtitle={subtitle}
      aside={RESIDENT_ASIDE}
      footer={
        <>
          Vendor or gate staff?{" "}
          <Link to="/vendor" className={linkClass}>Vendor portal</Link>
          <span aria-hidden="true" className="mx-2 text-border">|</span>
          <Link to="/guard" className={linkClass}>Guard portal</Link>
        </>
      }
    >
      <Tabs value={tab} onValueChange={switchTab} className="gap-6">
        <TabsList className="grid h-10 w-full grid-cols-2">
          <TabsTrigger value="resident">Resident</TabsTrigger>
          <TabsTrigger value="secretary">Secretary</TabsTrigger>
        </TabsList>

        <FormError message={error} />

        <TabsContent value="resident">
          {otpStep === "phone" ? (
            <form onSubmit={handlePhoneSubmit} className="grid gap-5">
              <Field label="WhatsApp number" htmlFor="otp-phone" hint="The number your society has on record. With or without +91.">
                <Input
                  id="otp-phone"
                  type="tel"
                  inputMode="tel"
                  className="h-10"
                  placeholder="98765 43210"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  autoComplete="tel"
                  required
                  disabled={loading}
                />
              </Field>
              <SubmitButton loading={loading} loadingText="Sending code…">Send code</SubmitButton>
            </form>
          ) : (
            <form onSubmit={handleOtpSubmit} className="grid gap-5">
              <Field label="One-time code" htmlFor="otp-code" hint={resent ? "A new code is on its way. Earlier codes no longer work." : "It expires in a few minutes."}>
                <Input
                  id="otp-code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  className="h-12 text-center font-mono text-xl font-semibold tracking-[0.5em] md:text-xl"
                  placeholder="••••••"
                  maxLength={6}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  autoFocus
                  required
                  disabled={loading}
                />
              </Field>

              {devOtp && (
                <div className="flex items-center justify-between gap-3 rounded-lg border border-amber-300/70 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                  <span>Dev mode: the code is <strong className="font-mono font-semibold tracking-wider">{devOtp}</strong></span>
                  <Button type="button" variant="outline" size="xs" onClick={() => setOtp(devOtp)}>Fill in</Button>
                </div>
              )}

              <SubmitButton loading={loading} loadingText="Verifying…" disabled={otp.length < 6}>Verify and sign in</SubmitButton>

              <div className="flex items-center justify-between text-sm">
                <button type="button" onClick={backToPhone} disabled={loading} className={`inline-flex items-center gap-1.5 disabled:opacity-50 ${linkClass}`}>
                  <ArrowLeft className="size-3.5" aria-hidden="true" />
                  Change number
                </button>
                <button type="button" onClick={handleResend} disabled={loading} className={`disabled:opacity-50 ${linkClass}`}>
                  Resend code
                </button>
              </div>
            </form>
          )}
        </TabsContent>

        <TabsContent value="secretary">
          <form onSubmit={handleSecSubmit} className="grid gap-5">
            <PasswordFields idPrefix="sec" form={secForm} setForm={setSecForm} loading={loading} usernamePlaceholder="e.g. BLD-ABC123" />
            <SubmitButton loading={loading} loadingText="Signing in…">Sign in</SubmitButton>
          </form>
        </TabsContent>
      </Tabs>
    </AuthLayout>
  );
}

// ── Forced password change (first sign-in with a temporary password) ────────

const ASIDE_BY_ROLE = { SOCIETY_ADMIN: RESIDENT_ASIDE, VENDOR: VENDOR_ASIDE, NEXSO_ADMIN: ADMIN_ASIDE };

export function ForcePasswordReset({ role, onReset, onSignOut, error, loading }) {
  const [form, setForm] = React.useState({ currentPassword: "", newPassword: "", confirm: "" });
  const [localError, setLocalError] = React.useState("");

  const set = (k) => (e) => { setForm((s) => ({ ...s, [k]: e.target.value })); setLocalError(""); };
  const mismatch = Boolean(form.confirm && form.newPassword !== form.confirm);

  const submit = (e) => {
    e.preventDefault();
    if (form.newPassword !== form.confirm) { setLocalError("New passwords do not match."); return; }
    if (form.newPassword.length < MIN_PASSWORD) { setLocalError(`New password must be at least ${MIN_PASSWORD} characters.`); return; }
    onReset(form);
  };

  return (
    <AuthLayout
      title="Set your password"
      subtitle="You signed in with a temporary password. Choose your own to continue."
      aside={ASIDE_BY_ROLE[role] ?? RESIDENT_ASIDE}
      footer={
        onSignOut && (
          <button type="button" onClick={onSignOut} className={linkClass}>
            Sign out instead
          </button>
        )
      }
    >
      <FormError message={localError || error} className="mb-5" />
      <form onSubmit={submit} className="grid gap-5">
        <Field label="Temporary password" htmlFor="reset-current">
          <PasswordInput id="reset-current" value={form.currentPassword} onChange={set("currentPassword")} autoComplete="current-password" required disabled={loading} />
        </Field>
        <Field label="New password" htmlFor="reset-new" hint={`At least ${MIN_PASSWORD} characters.`}>
          <PasswordInput id="reset-new" value={form.newPassword} onChange={set("newPassword")} autoComplete="new-password" required disabled={loading} />
        </Field>
        <Field label="Confirm new password" htmlFor="reset-confirm" error={mismatch ? "Passwords do not match." : null}>
          <PasswordInput
            id="reset-confirm"
            value={form.confirm}
            onChange={set("confirm")}
            autoComplete="new-password"
            required
            disabled={loading}
            aria-invalid={mismatch || undefined}
          />
        </Field>
        <SubmitButton loading={loading} loadingText="Saving…" disabled={mismatch}>Set password and continue</SubmitButton>
      </form>
    </AuthLayout>
  );
}
