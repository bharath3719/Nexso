/**
 * Nexso Admin portal: layout + routes. Loaded on demand by App.jsx, so its
 * pages (and the 3D society view) stay out of every other portal's bundle.
 */

import { Navigate, Route, Routes } from "react-router-dom";

import { AdminLayout }       from "../components/layout/AdminLayout.jsx";
import { Dashboard }         from "../pages/admin/Dashboard.jsx";
import { UsersPage }         from "../pages/admin/Users.jsx";
import { ComplaintsPage }    from "../pages/admin/Complaints.jsx";
import { VendorsPage }       from "../pages/admin/Vendors.jsx";
import { PaymentsPage }      from "../pages/admin/Payments.jsx";
import { MaintenancePage }   from "../pages/admin/Maintenance.jsx";
import { OnboardingPage }    from "../pages/admin/Onboarding.jsx";
import { OnboardingNewPage } from "../pages/admin/OnboardingNew.jsx";
import { SocietyDetailPage } from "../pages/admin/SocietyDetail.jsx";

export default function AdminPortal({ session, onLogout }) {
  return (
    <AdminLayout username={session.username} onLogout={onLogout}>
      <Routes>
        <Route path="/"               element={<Dashboard />} />
        <Route path="/onboarding"     element={<OnboardingPage />} />
        <Route path="/onboarding/new" element={<OnboardingNewPage />} />
        <Route path="/onboarding/:id" element={<SocietyDetailPage />} />
        <Route path="/users"          element={<UsersPage />} />
        <Route path="/complaints"     element={<ComplaintsPage />} />
        <Route path="/vendors"        element={<VendorsPage />} />
        <Route path="/payments"       element={<PaymentsPage />} />
        <Route path="/maintenance"    element={<MaintenancePage />} />
        <Route path="*"               element={<Navigate to="/" replace />} />
      </Routes>
    </AdminLayout>
  );
}
