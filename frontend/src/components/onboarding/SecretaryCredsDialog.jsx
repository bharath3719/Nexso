/**
 * SecretaryCredsDialog.jsx: shows a society's secretary login once, right
 * after the society is created (wizard step 1) or its password is reset (the
 * wizard's done screen and the society detail page). The temporary password
 * can't be fetched again, so the dialog only closes from its own button.
 * Replaces CredentialsBox.jsx.
 */

import * as React from "react";
import { Check, Copy, KeyRound, TriangleAlert } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";

/** Username + password, monospaced, each on its own line. */
export function CredentialRows({ username, password }) {
  return (
    <dl className="grid gap-2 rounded-lg border bg-muted/40 p-4 font-mono text-sm">
      <div className="flex items-baseline justify-between gap-4">
        <dt className="font-sans text-xs text-muted-foreground">Username</dt>
        <dd className="font-semibold break-all text-foreground">{username}</dd>
      </div>
      <div className="flex items-baseline justify-between gap-4">
        <dt className="font-sans text-xs text-muted-foreground">Password</dt>
        <dd className="font-semibold break-all text-foreground">{password}</dd>
      </div>
    </dl>
  );
}

/**
 * @param {{ username: string, tempPassword: string } | null} creds
 * @param {boolean} isReset  wording for a reset rather than a new account
 * @param {() => void} onDone
 */
export function SecretaryCredsDialog({ open, creds, isReset, onDone, doneText }) {
  const [copied, setCopied] = React.useState(false);

  const copy = () => {
    const text = `Nexso Secretary Login\nUsername: ${creds?.username}\nPassword: ${creds?.tempPassword}\nNote: Must change password on first login.`;
    navigator.clipboard?.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }).catch(() => {});
  };

  return (
    <Dialog open={open}>
      <DialogContent
        showCloseButton={false}
        onEscapeKeyDown={(e) => e.preventDefault()}
        onPointerDownOutside={(e) => e.preventDefault()}
        onInteractOutside={(e) => e.preventDefault()}
        className="sm:max-w-md"
      >
        <DialogHeader>
          <span className="mb-1 flex size-10 items-center justify-center rounded-full bg-brand-yellow/30 text-brand-navy">
            <KeyRound className="size-5" aria-hidden="true" />
          </span>
          <DialogTitle>{isReset ? "New secretary password" : "Secretary login created"}</DialogTitle>
          <DialogDescription>
            {isReset
              ? "A new temporary password has been generated. Share it with the society secretary."
              : "Note these down before you continue. The password can't be shown again."}
          </DialogDescription>
        </DialogHeader>

        <CredentialRows username={creds?.username} password={creds?.tempPassword} />

        <p className="flex items-start gap-2 text-xs text-muted-foreground">
          <TriangleAlert className="mt-px size-3.5 shrink-0 text-amber-600" aria-hidden="true" />
          The secretary is asked to change this password the first time they sign in.
        </p>

        <DialogFooter>
          <Button variant="outline" onClick={copy}>
            {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
            {copied ? "Copied" : "Copy both"}
          </Button>
          <Button onClick={onDone}>
            <Check aria-hidden="true" />
            {doneText || (isReset ? "Done" : "I've saved them, continue")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
