/**
 * Field.jsx: a form row with label, control, and hint or error text below.
 *
 *   <Field label="Title" htmlFor="ev-title" required error={errors.title}>
 *     <Input id="ev-title" … />
 *   </Field>
 */

import * as React from "react";
import { cn } from "cn";

import { Label } from "@/components/ui/label";

export function Field({ label, htmlFor, required, hint, error, className, children }) {
  return (
    // min-w-0: inside a grid row, let long select values truncate instead of
    // pushing the row wider than the dialog.
    <div className={cn("grid min-w-0 content-start gap-2", className)}>
      {label && (
        <Label htmlFor={htmlFor} className="gap-1 text-foreground/90">
          {label}
          {required && <span className="text-destructive" aria-hidden="true">*</span>}
        </Label>
      )}
      {children}
      {error
        ? <p className="text-xs text-destructive" role="alert">{error}</p>
        : hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

/** Inline error box for a form (the form-level counterpart of Field's `error`). */
export function FormError({ message, className }) {
  if (!message) return null;
  return (
    <div role="alert" className={cn("rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive", className)}>
      {message}
    </div>
  );
}
