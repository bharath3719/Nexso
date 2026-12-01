/**
 * ConfirmDialog.jsx: an in-app replacement for window.confirm().
 *
 *   const [confirm, confirmDialog] = useConfirm();
 *   …
 *   if (!(await confirm({ title: "Delete this event?", confirmText: "Delete", destructive: true }))) return;
 *   …
 *   return <>{…}{confirmDialog}</>;
 *
 * `confirm` resolves true on the confirm button, false on Cancel, Esc or a click outside.
 */

import * as React from "react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export function useConfirm() {
  const [open, setOpen] = React.useState(false);
  // Kept after close so the text doesn't vanish during the exit animation.
  const [opts, setOpts] = React.useState({});
  const resolveRef = React.useRef(null);

  const settle = React.useCallback((result) => {
    resolveRef.current?.(result);
    resolveRef.current = null;
    setOpen(false);
  }, []);

  const confirm = React.useCallback((options) => {
    resolveRef.current?.(false); // a second call supersedes an unanswered first one
    setOpts(options || {});
    setOpen(true);
    return new Promise((resolve) => { resolveRef.current = resolve; });
  }, []);

  // Never leave a caller awaiting forever if the page unmounts mid-question.
  React.useEffect(() => () => resolveRef.current?.(false), []);

  const dialog = (
    <AlertDialog open={open} onOpenChange={(o) => { if (!o) settle(false); }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{opts.title}</AlertDialogTitle>
          {opts.description && <AlertDialogDescription>{opts.description}</AlertDialogDescription>}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{opts.cancelText || "Cancel"}</AlertDialogCancel>
          <AlertDialogAction
            variant={opts.destructive ? "destructive" : "default"}
            onClick={() => settle(true)}
          >
            {opts.confirmText || "Confirm"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );

  return [confirm, dialog];
}
