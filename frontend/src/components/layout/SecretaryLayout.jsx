import React from "react";
import {
  Building2,
  CalendarDays,
  LayoutDashboard,
  Megaphone,
  ReceiptIndianRupee,
  Send,
  Ticket,
  Users,
  Vote,
  Wallet,
} from "lucide-react";
import { AppShell, TOPBAR_BUTTON_CLASS } from "../shell/AppShell.jsx";
import { GuideLauncher } from "../guide/GuideLauncher.jsx";
import { RouteErrorBoundary } from "../shared/ErrorBoundary.jsx";
// The unmigrated secretary pages rely on the sec-* classes defined here.
import "../../styles/SecretaryLayout.css";

const SECRETARY_NAV = [
  {
    items: [
      { title: "Dashboard", path: "/secretary", icon: LayoutDashboard },
    ],
  },
  {
    label: "Community",
    items: [
      { title: "Residents",     path: "/secretary/residents",     icon: Users },
      { title: "Tickets",       path: "/secretary/tickets",       icon: Ticket },
      { title: "Announcements", path: "/secretary/announcements", icon: Megaphone },
      { title: "Events",        path: "/secretary/events",        icon: CalendarDays },
      { title: "Polls",         path: "/secretary/polls",         icon: Vote },
      { title: "Broadcast",     path: "/secretary/broadcast",     icon: Send },
    ],
  },
  {
    label: "Money",
    items: [
      { title: "Finances",    path: "/secretary/expenses",    icon: Wallet },
      { title: "Maintenance", path: "/secretary/maintenance", icon: ReceiptIndianRupee },
    ],
  },
  {
    // Reached from the footer account menu, not the sidebar.
    items: [
      { title: "My profile", path: "/secretary/profile", icon: Users, hidden: true },
    ],
  },
];

export function SecretaryLayout({ children, societyName, username, onLogout }) {
  return (
    <AppShell
      navGroups={SECRETARY_NAV}
      rootPath="/secretary"
      context={{ title: societyName || "My Society", subtitle: "Secretary portal", icon: Building2 }}
      user={{ name: username || "Secretary", role: "Secretary" }}
      profilePath="/secretary/profile"
      onLogout={onLogout}
      actions={<GuideLauncher role="SOCIETY_ADMIN" className={TOPBAR_BUTTON_CLASS} />}
    >
      <RouteErrorBoundary>{children}</RouteErrorBoundary>
    </AppShell>
  );
}
