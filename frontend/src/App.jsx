import React, { Suspense, lazy, useEffect, useState, useCallback } from "react";
import { Route, Routes, useLocation } from "react-router-dom";
import { LoaderCircle } from "lucide-react";

import {
  AdminSignIn, VendorSignIn, ResidentSecretarySignIn, ForcePasswordReset,
} from "./pages/auth/AuthScreens.jsx";
import {
  saveSession, clearSession,
  getRole, getSocietyId, getSocietyName, getUsername, getVendorId,
  getResidentId, getUnitId, getUnitNumber, getResidentName,
  isLoggedIn,
} from "./utils/authSession.js";
import { api } from "./services/api.js";

// ─── Portals, loaded on demand ────────────────────────────────────────────────
// Each portal (its layout, pages and their dependencies) is its own chunk, so a
// resident never downloads the admin wizard and the sign-in screens stay light.
// The sign-in screens above are in the main bundle: signed-out visitors see
// them first.

const AdminPortal     = lazy(() => import("./portals/AdminPortal.jsx"));
const SecretaryPortal = lazy(() => import("./portals/SecretaryPortal.jsx"));
const ResidentPortal  = lazy(() => import("./portals/ResidentPortal.jsx"));
const VendorPortal    = lazy(() => import("./portals/VendorPortal.jsx"));
const GuardPortal     = lazy(() => import("./portals/GuardPortal.jsx"));
const PublicPassPage  = lazy(() =>
  import("./pages/public/PublicPassPage.jsx").then((m) => ({ default: m.PublicPassPage })),
);

/** Shown for the moment a portal's chunk is loading. */
function PortalLoading() {
  return (
    <div className="flex min-h-svh items-center justify-center bg-background" role="status">
      <LoaderCircle className="size-6 animate-spin text-muted-foreground" aria-hidden="true" />
      <span className="sr-only">Loading…</span>
    </div>
  );
}

// ─── App ──────────────────────────────────────────────────────────────────────

export default function App() {
  const location = useLocation();
  const [session, setSession] = useState(() => ({
    authed:             isLoggedIn(),
    role:               getRole(),
    societyId:          getSocietyId(),
    societyName:        getSocietyName(),
    username:           getUsername(),
    vendorId:           getVendorId(),
    residentId:         getResidentId(),
    unitId:             getUnitId(),
    unitNumber:         getUnitNumber(),
    residentName:       getResidentName(),
    forcePasswordReset: false,
    forceProfileSetup:  false,
  }));
  const [loginError,  setLoginError]  = useState("");
  const [resetError,  setResetError]  = useState("");
  const [loading,     setLoading]     = useState(false);

  // ── Session-expiry handler (fired by api.js on 401) ───────────────────────

  useEffect(() => {
    const handleUnauthorized = () => {
      setSession({ authed: false, role: null, societyId: null, societyName: null, username: null, vendorId: null, residentId: null, unitId: null, unitNumber: null, residentName: null, forcePasswordReset: false, forceProfileSetup: false });
      setLoginError("Your session has expired. Please sign in again.");
    };
    window.addEventListener("nexso:unauthorized", handleUnauthorized);
    return () => window.removeEventListener("nexso:unauthorized", handleUnauthorized);
  }, []);

  // Clear any stale login error when the user navigates between login pages.
  useEffect(() => {
    setLoginError("");
  }, [location.pathname]);

  // ── Admin login ───────────────────────────────────────────────────────────

  const handleLogin = useCallback(async ({ username, password }) => {
    setLoginError("");
    setLoading(true);
    try {
      const data = await api.auth.login(username, password);
      saveSession(data);
      setSession({
        authed:             true,
        role:               data.portalRole,
        societyId:          data.societyId,
        societyName:        data.societyName,
        username:           data.username,
        vendorId:           data.vendorId || null,
        residentId:         null,
        unitId:             null,
        unitNumber:         null,
        residentName:       null,
        forcePasswordReset: data.forcePasswordReset,
      });
    } catch (err) {
      setLoginError(
        err.code === "invalid_credentials"
          ? "Incorrect username or password."
          : err.status === 0
            ? "Could not reach the server. Is the backend running?"
            : "Login failed. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  // ── Resident OTP login ────────────────────────────────────────────────────

  const handleOtpLogin = useCallback(async ({ step, phone, otp }) => {
    setLoginError("");
    setLoading(true);
    try {
      if (step === "request") {
        const result = await api.auth.otpRequest(phone);
        setLoading(false);
        return result;          // returns { otp } in dev mode for display
      }
      // step === "verify"
      const data = await api.auth.otpVerify(phone, otp);
      saveSession(data);
      setSession({
        authed:            true,
        role:              "RESIDENT",
        societyId:         data.societyId,
        societyName:       data.societyName,
        username:          phone,
        vendorId:          null,
        residentId:        data.residentId,
        unitId:            data.unitId,
        unitNumber:        data.unitNumber,
        residentName:      data.name,
        forcePasswordReset: false,
        forceProfileSetup:  data.forceProfileSetup ?? false,
      });
    } catch (err) {
      setLoginError(
        err.code === "phone_not_registered"
          ? "This number is not registered in any society."
          : err.code === "phone_required"
            ? "Enter your 10-digit mobile number."
          : err.code === "invalid_or_expired_otp"
            ? "That code is wrong or has expired. Try again, or resend it."
            : err.status === 0
              ? "Could not reach the server."
              : "Login failed. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  // ── Force password reset ──────────────────────────────────────────────────

  const handlePasswordReset = useCallback(async ({ currentPassword, newPassword }) => {
    setResetError("");
    setLoading(true);
    try {
      await api.auth.changePassword(currentPassword, newPassword);
      setSession((s) => ({ ...s, forcePasswordReset: false }));
    } catch (err) {
      setResetError(
        err.code === "current_password_wrong"
          ? "The temporary password is incorrect."
          : err.code === "password_too_short"
            ? "Password must be at least 8 characters."
            : err.status === 0
              ? "Could not reach the server."
              : "Failed to change password.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  // ── Profile setup complete (first login) ─────────────────────────────────

  const handleProfileComplete = useCallback(() => {
    setSession((s) => ({ ...s, forceProfileSetup: false }));
  }, []);

  // ── Logout ────────────────────────────────────────────────────────────────

  const handleLogout = useCallback(() => {
    clearSession();
    setSession({ authed: false, role: null, societyId: null, societyName: null, username: null, vendorId: null, residentId: null, unitId: null, unitNumber: null, residentName: null, forcePasswordReset: false, forceProfileSetup: false });
    setLoginError("");
  }, []);

  // ── Render ────────────────────────────────────────────────────────────────

  function renderScreen() {
    if (location.pathname.startsWith("/pass/")) {
      return (
        <Routes>
          <Route path="/pass/:passCode" element={<PublicPassPage />} />
        </Routes>
      );
    }

    if (location.pathname.startsWith("/guard")) {
      return <GuardPortal />;
    }

    if (!session.authed) {
      if (location.pathname.startsWith("/admin")) {
        return <AdminSignIn onLogin={handleLogin} error={loginError} loading={loading} />;
      }
      if (location.pathname.startsWith("/vendor")) {
        return <VendorSignIn onLogin={handleLogin} error={loginError} loading={loading} />;
      }
      return (
        <ResidentSecretarySignIn
          onLogin={handleLogin}
          onOtpLogin={handleOtpLogin}
          onClearError={() => setLoginError("")}
          error={loginError}
          loading={loading}
        />
      );
    }

    if (session.forcePasswordReset) {
      return (
        <ForcePasswordReset
          role={session.role}
          onReset={handlePasswordReset}
          onSignOut={handleLogout}
          error={resetError}
          loading={loading}
        />
      );
    }

    switch (session.role) {
      case "RESIDENT":
        return <ResidentPortal session={session} onLogout={handleLogout} onProfileComplete={handleProfileComplete} />;
      case "SOCIETY_ADMIN":
        return <SecretaryPortal session={session} onLogout={handleLogout} />;
      case "VENDOR":
        return <VendorPortal session={session} onLogout={handleLogout} />;
      default:
        return <AdminPortal session={session} onLogout={handleLogout} />;
    }
  }

  return <Suspense fallback={<PortalLoading />}>{renderScreen()}</Suspense>;
}
