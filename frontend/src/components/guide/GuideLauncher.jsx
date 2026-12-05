/**
 * GuideLauncher.jsx
 * ──────────────────
 * The "Guide" control that sits in every portal header. Owns the open/closed
 * state so each layout only has to drop in <GuideLauncher role="…" />.
 *
 * The drawer itself is loaded lazily — the guide content is sizeable and most
 * sessions never open it. Once opened it stays mounted, so the dialog can play
 * its exit animation and reopens on the section the reader left.
 */

import React from "react";
import { CircleHelp } from "lucide-react";

const GuideDrawer = React.lazy(() =>
  import("./GuideDrawer.jsx").then((m) => ({ default: m.GuideDrawer })),
);

// Every portal passes AppShell's TOPBAR_BUTTON_CLASS so the launcher matches
// its top bar. The label collapses to the icon on phones.
export function GuideLauncher({ role, className }) {
  const [open,    setOpen]    = React.useState(false);
  const [mounted, setMounted] = React.useState(false);
  const buttonRef = React.useRef(null);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className={className}
        onClick={() => { setMounted(true); setOpen(true); }}
        title="How this portal works"
        aria-label="Open the guide"
        aria-haspopup="dialog"
      >
        <CircleHelp size={16} aria-hidden="true" />
        <span className="max-sm:sr-only">Guide</span>
      </button>

      {mounted && (
        <React.Suspense fallback={null}>
          <GuideDrawer role={role} open={open} onOpenChange={setOpen} returnFocusRef={buttonRef} />
        </React.Suspense>
      )}
    </>
  );
}
