/**
 * Secretary (SOCIETY_ADMIN) portal: layout + routes. Loaded on demand by App.jsx.
 */

import { Navigate, Route, Routes } from "react-router-dom";

import { SecretaryLayout }        from "../components/layout/SecretaryLayout.jsx";
import { SecretaryDashboard }     from "../pages/secretary/SecretaryDashboard.jsx";
import { SecretaryResidents }     from "../pages/secretary/SecretaryResidents.jsx";
import { SecretaryTickets }       from "../pages/secretary/SecretaryTickets.jsx";
import { SecretaryProfile }       from "../pages/secretary/SecretaryProfile.jsx";
import { SecretaryMaintenance }   from "../pages/secretary/SecretaryMaintenance.jsx";
import { SecretaryAnnouncements } from "../pages/secretary/SecretaryAnnouncements.jsx";
import { SecretaryEvents }        from "../pages/secretary/SecretaryEvents.jsx";
import { SecretaryPolls }         from "../pages/secretary/SecretaryPolls.jsx";
import { SecretaryBroadcast }     from "../pages/secretary/SecretaryBroadcast.jsx";
import { SecretaryExpenses }      from "../pages/secretary/SecretaryExpenses.jsx";

export default function SecretaryPortal({ session, onLogout }) {
  return (
    <SecretaryLayout
      societyName={session.societyName}
      username={session.username}
      onLogout={onLogout}
    >
      <Routes>
        <Route path="/"                        element={<Navigate to="/secretary" replace />} />
        <Route path="/secretary"               element={<SecretaryDashboard societyId={session.societyId} societyName={session.societyName} />} />
        <Route path="/secretary/residents"     element={<SecretaryResidents societyId={session.societyId} />} />
        <Route path="/secretary/tickets"       element={<SecretaryTickets />} />
        <Route path="/secretary/announcements" element={<SecretaryAnnouncements />} />
        <Route path="/secretary/events"        element={<SecretaryEvents />} />
        <Route path="/secretary/polls"         element={<SecretaryPolls />} />
        <Route path="/secretary/broadcast"     element={<SecretaryBroadcast />} />
        <Route path="/secretary/expenses"      element={<SecretaryExpenses />} />
        <Route path="/secretary/maintenance"   element={<SecretaryMaintenance />} />
        <Route path="/secretary/profile"       element={<SecretaryProfile onLogout={onLogout} />} />
        <Route path="*"                        element={<Navigate to="/secretary" replace />} />
      </Routes>
    </SecretaryLayout>
  );
}
