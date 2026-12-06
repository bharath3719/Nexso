/**
 * Guard portal: sign-in + gate screen, self-contained. It keeps its own
 * session in localStorage (`nexso_guard_session` / `nexso_guard_token`) and
 * shares no auth state with the other portals. Loaded on demand by App.jsx
 * for any `/guard…` URL.
 */

import { useCallback, useEffect, useState } from "react";

import { GuardLogin }     from "../pages/guard/GuardLogin.jsx";
import { GuardDashboard } from "../pages/guard/GuardDashboard.jsx";
import { api } from "../services/api.js";

const GUARD_KEY = "nexso_guard_session";

function getGuardSession() {
  try { return JSON.parse(localStorage.getItem(GUARD_KEY) || "null"); } catch { return null; }
}
function saveGuardSession(data) {
  localStorage.setItem(GUARD_KEY, JSON.stringify(data));
}
function clearGuardSession() {
  localStorage.removeItem(GUARD_KEY);
}

export default function GuardPortal() {
  const [session, setSession] = useState(() => getGuardSession());
  const [error,   setError]   = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const handleUnauthorized = () => {
      clearGuardSession();
      setSession(null);
      setError("Session expired. Please sign in again.");
    };
    // Guard portal re-uses the same event but only cares when we're on /guard
    window.addEventListener("nexso:unauthorized", handleUnauthorized);
    return () => window.removeEventListener("nexso:unauthorized", handleUnauthorized);
  }, []);

  const handleLogin = useCallback(async ({ username, password }) => {
    setError(""); setLoading(true);
    try {
      const data = await api.guard.login(username, password);
      const sess = { token: data.token, societyId: data.societyId, societyName: data.societyName, username: data.username };
      saveGuardSession(sess);
      // Store token so api.js can attach it for guard calls
      localStorage.setItem("nexso_guard_token", data.token);
      setSession(sess);
    } catch (err) {
      setError(
        err.code === "invalid_credentials" ? "Incorrect username or password." :
        err.code === "account_inactive"    ? "This account is inactive." :
        err.status === 0                    ? "Could not reach the server. Is the backend running?" :
        "Login failed. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const handleLogout = useCallback(() => {
    clearGuardSession();
    localStorage.removeItem("nexso_guard_token");
    setSession(null);
    setError("");
  }, []);

  if (!session) {
    return <GuardLogin onLogin={handleLogin} error={error} loading={loading} />;
  }

  return (
    <GuardDashboard
      societyName={session.societyName}
      onLogout={handleLogout}
    />
  );
}
