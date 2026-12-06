/**
 * UpiSetupModal.jsx
 * ──────────────────
 * One-time (rarely-changed) setup of the society's collection UPI ID.
 *
 * This is the account every resident's maintenance payment lands in, so the
 * modal deliberately makes it hard to save something wrong by accident:
 *
 *   1. the ID is validated live against the same VPA shape the backend enforces
 *      (`services/upiService.js` → isValidVpa), so blank / malformed input can
 *      never reach Save;
 *   2. Save is disabled until the value actually changed;
 *   3. a review step echoes the ID back — exactly as the resident's UPI app will
 *      show it — and needs a second, separate click to commit.
 *
 * Clearing the ID is a separate, explicitly-confirmed action rather than
 * "save an empty box", because an empty box is almost always a slip.
 *
 * Mounted only while open (the callers render it conditionally). Used by the
 * secretary Maintenance and Profile pages and by the admin Maintenance page.
 */
import * as React from "react";
import { LoaderCircle, TriangleAlert } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/blocks/Field";

/** Mirrors isValidVpa() in backend/src/services/upiService.js. */
const VPA_RE = /^[\w.\-]{2,64}@[a-zA-Z]{2,64}$/;

export function isValidUpiId(value) {
  return VPA_RE.test(String(value || "").trim());
}

function upiError(raw) {
  const value = String(raw || "").trim();
  if (!value)               return "Enter the society's UPI ID.";
  if (!value.includes("@")) return "A UPI ID looks like name@bank — the @ is missing.";
  if (/\s/.test(value))     return "A UPI ID cannot contain spaces.";
  if (!VPA_RE.test(value))  return "That doesn't look like a valid UPI ID. Example: greenwood.soc@okicici";
  return "";
}

export function UpiSetupModal({
  currentUpiId     = "",
  currentPayeeName = "",
  societyName      = "",
  /** The admin society endpoint has no payee-name column — hide the field there
   *  rather than collect a value that would be silently dropped. */
  allowPayeeName   = true,
  saving           = false,
  onSave,
  onClose,
}) {
  const [step,    setStep]    = React.useState("edit"); // 'edit' | 'review' | 'remove'
  const [upi,     setUpi]     = React.useState(currentUpiId || "");
  const [payee,   setPayee]   = React.useState(currentPayeeName || "");
  const [touched, setTouched] = React.useState(false);

  const trimmedUpi   = upi.trim();
  const trimmedPayee = payee.trim();
  const error        = upiError(trimmedUpi);
  const changed      = trimmedUpi !== (currentUpiId || "").trim()
                    || (allowPayeeName && trimmedPayee !== (currentPayeeName || "").trim());
  const canContinue  = !error && changed && !saving;
  const displayPayee = trimmedPayee || societyName || "Society";

  const commit = (payload) => { if (!saving) onSave(payload); };

  const title = step === "remove"
    ? "Remove UPI ID"
    : currentUpiId ? "Change collection UPI ID" : "Set up collection UPI ID";

  return (
    <Dialog open onOpenChange={(o) => { if (!o && !saving) onClose(); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            {step === "review" ? "Check this carefully before saving." : "Where residents' maintenance payments are sent."}
          </DialogDescription>
        </DialogHeader>

        {/* ── Step 1: edit ───────────────────────────────────────────────── */}
        {step === "edit" && (
          <form
            id="upi-form"
            className="grid gap-4"
            onSubmit={(e) => { e.preventDefault(); setTouched(true); if (canContinue) setStep("review"); }}
          >
            <p className="text-sm leading-relaxed text-muted-foreground">
              Set this once. It appears on every bill, reminder and pay link, and it's the account
              residents' money actually goes to, so double-check it against your society's bank
              passbook or UPI app.
            </p>
            <Field label="Society UPI ID" htmlFor="upi-id" required error={touched ? error : null}>
              <Input
                id="upi-id"
                className="font-mono"
                placeholder="greenwood.soc@okicici"
                value={upi}
                onChange={(e) => { setUpi(e.target.value); setTouched(true); }}
                onBlur={() => setTouched(true)}
                aria-invalid={(touched && !!error) || undefined}
                disabled={saving}
                autoComplete="off"
                spellCheck={false}
                autoFocus
              />
            </Field>
            {allowPayeeName && (
              <Field
                label="Payee name"
                htmlFor="upi-payee"
                hint="Optional. What residents see as the payee. Defaults to your society name."
              >
                <Input
                  id="upi-payee"
                  placeholder={societyName || "Shown in the resident's UPI app"}
                  value={payee}
                  onChange={(e) => setPayee(e.target.value)}
                  disabled={saving}
                  maxLength={50}
                />
              </Field>
            )}
            {currentUpiId && (
              <p className="text-xs text-muted-foreground">
                Currently collecting to <strong className="font-mono font-medium text-foreground">{currentUpiId}</strong>.{" "}
                <button
                  type="button"
                  onClick={() => setStep("remove")}
                  disabled={saving}
                  className="font-medium text-destructive underline underline-offset-2 hover:no-underline"
                >
                  Remove it
                </button>
              </p>
            )}
          </form>
        )}

        {/* ── Step 2: review ─────────────────────────────────────────────── */}
        {step === "review" && (
          <div className="grid gap-4">
            <div className="flex gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
              <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden="true" />
              <p>Every maintenance payment from now on goes to this ID. Nexso cannot recover money sent to a wrong UPI ID.</p>
            </div>
            <div className="overflow-hidden rounded-lg border">
              <p className="bg-muted/60 px-4 py-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                What the resident will see
              </p>
              <div className="grid gap-3 p-4">
                <div>
                  <p className="text-xs text-muted-foreground">Paying to</p>
                  <p className="text-base font-semibold text-foreground">{displayPayee}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">UPI ID</p>
                  <p className="font-mono text-base font-semibold break-all text-brand-navy">{trimmedUpi}</p>
                </div>
              </div>
            </div>
            {currentUpiId && currentUpiId.trim() !== trimmedUpi && (
              <p className="text-xs text-muted-foreground">
                Replaces <span className="font-mono line-through">{currentUpiId}</span>
              </p>
            )}
          </div>
        )}

        {/* ── Remove ─────────────────────────────────────────────────────── */}
        {step === "remove" && (
          <div className="grid gap-2 text-sm">
            <p className="text-foreground">Remove <strong className="font-mono">{currentUpiId}</strong>?</p>
            <p className="text-muted-foreground">
              Bills and reminders will go out without a payment option, and residents won't be able
              to pay online until you set a new UPI ID.
            </p>
          </div>
        )}

        <DialogFooter>
          {step === "edit" ? (
            <>
              <Button variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
              <Button type="submit" form="upi-form" disabled={!canContinue}>Review</Button>
            </>
          ) : (
            <>
              <Button variant="outline" onClick={() => setStep("edit")} disabled={saving}>Back</Button>
              {step === "review" ? (
                <Button
                  onClick={() => commit(allowPayeeName
                    ? { maintenance_upi_id: trimmedUpi, maintenance_payee_name: trimmedPayee }
                    : { maintenance_upi_id: trimmedUpi })}
                  disabled={saving}
                >
                  {saving && <LoaderCircle className="animate-spin" />}
                  {saving ? "Saving…" : "Yes, this is correct"}
                </Button>
              ) : (
                <Button variant="destructive" onClick={() => commit({ maintenance_upi_id: "" })} disabled={saving}>
                  {saving && <LoaderCircle className="animate-spin" />}
                  {saving ? "Removing…" : "Remove UPI ID"}
                </Button>
              )}
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
