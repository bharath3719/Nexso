import React from "react";
import { useNavigate } from "react-router-dom";
import { Bell, LayoutDashboard, Ticket, UserRound, Wrench } from "lucide-react";
import { cn } from "cn";

import { AppShell, TOPBAR_BUTTON_CLASS } from "../shell/AppShell.jsx";
import { GuideLauncher } from "../guide/GuideLauncher.jsx";
import { RouteErrorBoundary } from "../shared/ErrorBoundary.jsx";
import { api } from "../../services/api.js";
import { VENDOR_TICKETS_CHANGED } from "../../pages/vendor/VendorTicketSheet.jsx";

const POLL_MS = 30_000;

/**
 * Count of tickets waiting at ASSIGNED: the bell in the top bar and the badge
 * on "My tickets". Polled every 30s (guideContent.js quotes that interval),
 * and re-read straight away when the vendor moves a ticket.
 */
function useNewTicketCount() {
  const [count, setCount] = React.useState(0);

  React.useEffect(() => {
    let cancelled = false;
    async function poll() {
      try {
        const data = await api.vendorPortal.notifications();
        if (!cancelled) setCount(data?.count ?? 0);
      } catch { /* keep the last count on a network blip */ }
    }
    poll();
    const interval = setInterval(poll, POLL_MS);
    window.addEventListener(VENDOR_TICKETS_CHANGED, poll);
    return () => {
      cancelled = true;
      clearInterval(interval);
      window.removeEventListener(VENDOR_TICKETS_CHANGED, poll);
    };
  }, []);

  return count;
}

function NotificationBell({ count }) {
  const navigate = useNavigate();
  const label = count > 0
    ? `${count} new ${count === 1 ? "ticket" : "tickets"} waiting to start`
    : "No new tickets";

  return (
    <button
      type="button"
      onClick={() => navigate("/vendor/tickets?status=ASSIGNED")}
      title={label}
      aria-label={label}
      className={cn(TOPBAR_BUTTON_CLASS, "relative w-8 justify-center px-0")}
    >
      <Bell className="size-4" aria-hidden="true" />
      {count > 0 && (
        <span
          aria-hidden="true"
          className="absolute -top-1.5 -right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] leading-none font-semibold text-white ring-2 ring-background tabular-nums"
        >
          {count > 99 ? "99+" : count}
        </span>
      )}
    </button>
  );
}

export function VendorLayout({ children, vendorName, onLogout }) {
  const newCount = useNewTicketCount();

  const navGroups = React.useMemo(() => [
    {
      items: [
        { title: "Dashboard",  path: "/vendor",         icon: LayoutDashboard },
        { title: "My tickets", path: "/vendor/tickets", icon: Ticket, badge: newCount, badgeLabel: `${newCount} new` },
      ],
    },
    {
      // Reached from the footer account menu, not the sidebar.
      items: [
        { title: "My profile", path: "/vendor/profile", icon: UserRound, hidden: true },
      ],
    },
  ], [newCount]);

  return (
    <AppShell
      navGroups={navGroups}
      rootPath="/vendor"
      context={{ title: vendorName || "My business", subtitle: "Vendor portal", icon: Wrench }}
      user={{ name: vendorName || "Vendor", role: "Vendor" }}
      profilePath="/vendor/profile"
      onLogout={onLogout}
      actions={
        <>
          <GuideLauncher role="VENDOR" className={TOPBAR_BUTTON_CLASS} />
          <NotificationBell count={newCount} />
        </>
      }
    >
      <RouteErrorBoundary>{children}</RouteErrorBoundary>
    </AppShell>
  );
}
