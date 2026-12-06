import React from "react";
import {
  Building2,
  CalendarDays,
  House,
  IdCard,
  Megaphone,
  ReceiptIndianRupee,
  UserRound,
  Vote,
  Wrench,
} from "lucide-react";
import { AppShell } from "../shell/AppShell.jsx";
import { RouteErrorBoundary } from "../shared/ErrorBoundary.jsx";

const RESIDENT_NAV = [
  {
    items: [
      { title: "Home", path: "/resident", icon: House },
    ],
  },
  {
    label: "My home",
    items: [
      { title: "My payments",    path: "/resident/billing",        icon: ReceiptIndianRupee },
      { title: "Complaints",     path: "/resident/complaints",     icon: Wrench },
      { title: "Visitor passes", path: "/resident/visitor-passes", icon: IdCard },
    ],
  },
  {
    label: "Community",
    items: [
      { title: "Announcements", path: "/resident/announcements", icon: Megaphone },
      { title: "Events",        path: "/resident/events",        icon: CalendarDays },
      { title: "Polls",         path: "/resident/polls",         icon: Vote },
    ],
  },
  {
    // Reached from the footer account menu, not the sidebar.
    items: [
      { title: "My profile", path: "/resident/profile", icon: UserRound, hidden: true },
    ],
  },
];

/**
 * `isFirstSetup`: App.jsx renders only the profile form until the resident has
 * filled it in, whatever the URL. The nav is left out then, since every link
 * would land back on the same form.
 */
export function ResidentLayout({ children, unitNumber, societyName, residentName, isFirstSetup = false, onLogout }) {
  const unitLabel = unitNumber ? `Unit ${unitNumber}` : null;

  return (
    <AppShell
      navGroups={isFirstSetup ? [] : RESIDENT_NAV}
      rootPath="/resident"
      context={{ title: societyName || "My society", subtitle: "Resident portal", icon: Building2 }}
      user={{ name: residentName || "Resident", role: ["Resident", unitLabel].filter(Boolean).join(" · ") }}
      profilePath={isFirstSetup ? undefined : "/resident/profile"}
      onLogout={onLogout}
      pageTitle={isFirstSetup ? "Complete your profile" : undefined}
    >
      <RouteErrorBoundary>{children}</RouteErrorBoundary>
    </AppShell>
  );
}
