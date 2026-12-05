/**
 * Toast.jsx: a single transient message in the bottom-right corner.
 *
 *   const [toast, showToast] = useShowToast();
 *   …
 *   showToast("Saved.");
 *   return <>{…}<Toast msg={toast} /></>;
 *
 * Started life in maintenance/MaintenanceShared.jsx, which still re-exports it.
 */

import * as React from "react";

export function Toast({ msg }) {
  if (!msg) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed right-4 bottom-4 z-[60] max-w-sm animate-in rounded-lg bg-brand-navy px-4 py-3 text-sm text-white shadow-lg fade-in-0 slide-in-from-bottom-2 sm:right-6 sm:bottom-6"
    >
      {msg}
    </div>
  );
}

export function useShowToast() {
  const [toast, setToast] = React.useState("");
  const timerRef = React.useRef(null);
  React.useEffect(() => () => clearTimeout(timerRef.current), []);
  const showToast = React.useCallback((msg) => {
    setToast(msg);
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setToast(""), 3200);
  }, []);
  return [toast, showToast];
}
