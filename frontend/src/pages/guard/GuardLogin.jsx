/**
 * GuardLogin.jsx: sign-in for the gate guard (guard_accounts, one per society,
 * set up by Nexso on the society's page). Same frame as the other portals.
 */

import * as React from "react";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

import { Input } from "@/components/ui/input";
import { Field, FormError } from "@/components/blocks/Field";
import { AuthLayout, GUARD_ASIDE } from "@/pages/auth/AuthLayout.jsx";
import { PasswordInput, SubmitButton } from "@/pages/auth/AuthScreens.jsx";

export function GuardLogin({ onLogin, error, loading }) {
  const [form, setForm] = React.useState({ username: "", password: "" });
  const set = (k) => (e) => setForm((s) => ({ ...s, [k]: e.target.value }));
  const submit = (e) => { e.preventDefault(); onLogin(form); };

  return (
    <AuthLayout
      title="Guard sign-in"
      subtitle="Sign in with the gate login you were given to check visitor passes."
      aside={GUARD_ASIDE}
      footer={
        <Link to="/" className="inline-flex items-center gap-1.5 font-medium text-brand-navy underline-offset-4 hover:underline focus-visible:underline focus-visible:outline-none">
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          Resident or secretary sign-in
        </Link>
      }
    >
      <FormError message={error} className="mb-5" />
      <form onSubmit={submit} className="grid gap-5">
        <Field label="Username" htmlFor="guard-username">
          <Input
            id="guard-username"
            className="h-10"
            value={form.username}
            onChange={set("username")}
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            required
            disabled={loading}
          />
        </Field>
        <Field label="Password" htmlFor="guard-password">
          <PasswordInput
            id="guard-password"
            value={form.password}
            onChange={set("password")}
            autoComplete="current-password"
            required
            disabled={loading}
          />
        </Field>
        <SubmitButton loading={loading} loadingText="Signing in…">Sign in</SubmitButton>
      </form>
    </AuthLayout>
  );
}
