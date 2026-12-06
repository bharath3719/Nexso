/**
 * Resident portal: layout + routes. Loaded on demand by App.jsx.
 *
 * While `session.forceProfileSetup` is set (first sign-in), only the profile
 * form renders, whatever the URL.
 */

import { Navigate, Route, Routes } from "react-router-dom";

import { ResidentLayout }        from "../components/layout/ResidentLayout.jsx";
import { ResidentDashboard }     from "../pages/resident/ResidentDashboard.jsx";
import { ResidentAnnouncements } from "../pages/resident/ResidentAnnouncements.jsx";
import { ResidentVisitorPasses } from "../pages/resident/ResidentVisitorPasses.jsx";
import { ResidentBilling }       from "../pages/resident/ResidentBilling.jsx";
import { ResidentProfile }       from "../pages/resident/ResidentProfile.jsx";
import { ResidentComplaints }    from "../pages/resident/ResidentComplaints.jsx";
import { ResidentEvents }        from "../pages/resident/ResidentEvents.jsx";
import { ResidentPolls }         from "../pages/resident/ResidentPolls.jsx";

export default function ResidentPortal({ session, onLogout, onProfileComplete }) {
  if (session.forceProfileSetup) {
    return (
      <ResidentLayout
        unitNumber={session.unitNumber}
        societyName={session.societyName}
        residentName={session.residentName}
        isFirstSetup
        onLogout={onLogout}
      >
        <ResidentProfile isFirstSetup onComplete={onProfileComplete} />
      </ResidentLayout>
    );
  }

  return (
    <ResidentLayout
      unitNumber={session.unitNumber}
      societyName={session.societyName}
      residentName={session.residentName}
      onLogout={onLogout}
    >
      <Routes>
        <Route path="/"                        element={<Navigate to="/resident" replace />} />
        <Route path="/resident"                element={<ResidentDashboard unitNumber={session.unitNumber} societyName={session.societyName} residentName={session.residentName} />} />
        <Route path="/resident/billing"        element={<ResidentBilling />} />
        <Route path="/resident/announcements"  element={<ResidentAnnouncements />} />
        <Route path="/resident/visitor-passes" element={<ResidentVisitorPasses />} />
        <Route path="/resident/complaints"     element={<ResidentComplaints />} />
        <Route path="/resident/events"         element={<ResidentEvents />} />
        <Route path="/resident/polls"          element={<ResidentPolls />} />
        <Route path="/resident/profile"        element={<ResidentProfile onComplete={onProfileComplete} />} />
        <Route path="*"                        element={<Navigate to="/resident" replace />} />
      </Routes>
    </ResidentLayout>
  );
}
