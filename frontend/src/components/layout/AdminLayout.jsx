import React from "react";
import { matchPath, useLocation } from "react-router-dom";
import {
  Building2,
  CreditCard,
  LayoutDashboard,
  MessageSquareWarning,
  ReceiptIndianRupee,
  ShieldCheck,
  Store,
  Users,
} from "lucide-react";

import { AppShell, TOPBAR_BUTTON_CLASS } from "../shell/AppShell.jsx";
import { GuideLauncher } from "../guide/GuideLauncher.jsx";
import { RouteErrorBoundary } from "../shared/ErrorBoundary.jsx";
import { api } from "../../services/api.js";
import { ADMIN_TICKETS_CHANGED } from "../../pages/admin/AdminTicketSheet.jsx";

const POLL_MS = 30_000;

/**
 * Open + Assigned tickets across the platform: the badge on Dashboard.
 * Polled every 30s (guideContent.js quotes that interval) and re-read at once
 * when a ticket is saved from the admin ticket sheet.
 */
function useWaitingTicketCount() {
  const [count, setCount] = React.useState(0);

  React.useEffect(() => {
    let cancelled = false;
    async function poll() {
      try {
        const d = await api.tickets.stats();
        if (!cancelled) setCount((d?.open ?? 0) + (d?.assigned ?? 0));
      } catch { /* keep the last count on a network blip */ }
    }
    poll();
    const interval = setInterval(poll, POLL_MS);
    window.addEventListener(ADMIN_TICKETS_CHANGED, poll);
    return () => {
      cancelled = true;
      clearInterval(interval);
      window.removeEventListener(ADMIN_TICKETS_CHANGED, poll);
    };
  }, []);

  return count;
}

// Sub-pages of Onboarding that deserve their own name in the top bar. The
// sidebar still highlights Onboarding for them (matched by prefix).
const SUB_PAGE_TITLES = [
  { pattern: "/onboarding/new", title: "Add society" },
  { pattern: "/onboarding/:id", title: "Society" },
];

export function AdminLayout({ children, username, onLogout }) {
  const { pathname } = useLocation();
  const waiting = useWaitingTicketCount();

  const navGroups = React.useMemo(() => [
    {
      items: [
        {
          title: "Dashboard", path: "/", icon: LayoutDashboard,
          badge: waiting, badgeLabel: `${waiting} waiting on a vendor`,
        },
      ],
    },
    {
      label: "Operations",
      items: [
        { title: "Complaints", path: "/complaints", icon: MessageSquareWarning },
        { title: "Vendors",    path: "/vendors",    icon: Store },
        { title: "Users",      path: "/users",      icon: Users },
      ],
    },
    {
      label: "Societies",
      items: [
        { title: "Onboarding", path: "/onboarding", icon: Building2 },
      ],
    },
    {
      label: "Money",
      items: [
        { title: "Maintenance", path: "/maintenance", icon: ReceiptIndianRupee },
        { title: "Payments",    path: "/payments",    icon: CreditCard },
      ],
    },
  ], [waiting]);

  const pageTitle = SUB_PAGE_TITLES.find((p) => matchPath(p.pattern, pathname))?.title;

  return (
    <AppShell
      navGroups={navGroups}
      rootPath="/"
      context={{ title: "Nexso Admin", subtitle: "All societies", icon: ShieldCheck }}
      user={{ name: username || "Admin", role: "Nexso admin" }}
      onLogout={onLogout}
      pageTitle={pageTitle}
      actions={<GuideLauncher role="NEXSO_ADMIN" className={TOPBAR_BUTTON_CLASS} />}
    >
      <RouteErrorBoundary>{children}</RouteErrorBoundary>
    </AppShell>
  );
}
