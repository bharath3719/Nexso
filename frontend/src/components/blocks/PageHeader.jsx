import * as React from "react";
import { cn } from "cn";

/**
 * PageHeader — title row at the top of a migrated page. The Tailwind
 * counterpart of components/shared/PageHeader.jsx, which stays for Fluent pages.
 */
export function PageHeader({ title, description, actions, className }) {
  return (
    <div className={cn("flex flex-wrap items-end justify-between gap-4", className)}>
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  );
}
