import React from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { ErrorBoundary } from "./components/shared/ErrorBoundary.jsx";
// Inter, bundled locally rather than pulled from Google Fonts. (Before the UI
// migration it was declared everywhere but never loaded, so every screen fell
// back to Segoe UI.)
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/700.css";
import "./styles/tailwind.css";
import App from "./App.jsx";

// Portals are lazy-loaded chunks (App.jsx). A tab opened before a deploy asks
// for chunk files the new build no longer has; reload once to pick up the new
// build. The 10s guard stops a real outage from looping: the second failure
// falls through to the ErrorBoundary's "Reload page" screen instead.
window.addEventListener("vite:preloadError", (event) => {
  const KEY = "nexso_chunk_reload_at";
  try {
    if (Date.now() - Number(sessionStorage.getItem(KEY) || 0) < 10_000) return;
    sessionStorage.setItem(KEY, String(Date.now()));
  } catch {
    return; // no sessionStorage: can't guard against a loop, so don't reload
  }
  event.preventDefault();
  window.location.reload();
});

createRoot(document.getElementById("root")).render(
  <ErrorBoundary>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </ErrorBoundary>
);
