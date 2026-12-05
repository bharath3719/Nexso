/**
 * Vendor portal: layout + routes. Loaded on demand by App.jsx.
 */

import { Navigate, Route, Routes } from "react-router-dom";

import { VendorLayout }    from "../components/layout/VendorLayout.jsx";
import { VendorDashboard } from "../pages/vendor/VendorDashboard.jsx";
import { VendorTickets }   from "../pages/vendor/VendorTickets.jsx";
import { VendorProfile }   from "../pages/vendor/VendorProfile.jsx";

export default function VendorPortal({ session, onLogout }) {
  const vendorName = session.username;
  return (
    <VendorLayout vendorName={vendorName} onLogout={onLogout}>
      <Routes>
        <Route path="/"               element={<Navigate to="/vendor" replace />} />
        <Route path="/vendor"         element={<VendorDashboard vendorName={vendorName} />} />
        <Route path="/vendor/tickets" element={<VendorTickets />} />
        <Route path="/vendor/profile" element={<VendorProfile onLogout={onLogout} />} />
        <Route path="*"               element={<Navigate to="/vendor" replace />} />
      </Routes>
    </VendorLayout>
  );
}
