import * as React from "react";
import { CircleAlert, RotateCw } from "lucide-react";
import { cn } from "cn";

/**
 * Formats an API error into a user-friendly string.
 * @param {any} err  - thrown error (ideally an ApiError from api.js)
 * @param {string} fallback - message to use when err has no useful message
 */
export function getErrMsg(err, fallback = "Something went wrong. Please try again.") {
  if (!err) return fallback;
  if (err.status === 0) return "Could not reach the server. Check your connection.";
  return err.message || fallback;
}

/**
 * Page-level error banner, used across all portals.
 *
 * @param {string}   message   - error text to display; renders nothing if falsy
 * @param {Function} [onRetry] - if provided, shows a "Retry" button
 */
export function ErrorBanner({ message, onRetry, className }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className={cn(
        "flex items-center gap-3 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive",
        className,
      )}
    >
      <CircleAlert className="size-4 shrink-0" aria-hidden="true" />
      <span className="min-w-0 flex-1">{message}</span>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md border border-destructive/30 bg-card px-2.5 text-xs font-semibold transition-colors hover:bg-destructive/10 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          <RotateCw className="size-3.5" aria-hidden="true" />
          Retry
        </button>
      )}
    </div>
  );
}
