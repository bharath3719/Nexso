import React from "react";

// Fluent-era ticket status pill, used by the admin TicketsTable until it
// migrates (Phase 4). Migrated pages use blocks/TicketStatusBadge instead.

export const STATUS_COLORS = {
  OPEN:        { bg: "#fef2f2", color: "#dc2626" },
  ASSIGNED:    { bg: "#fffbeb", color: "#d97706" },
  IN_PROGRESS: { bg: "#eff6ff", color: "#2563eb" },
  RESOLVED:    { bg: "#f0fdf4", color: "#16a34a" },
  CLOSED:      { bg: "#f8fafc", color: "#64748b" },
};

export function StatusBadge({ status }) {
  const c = STATUS_COLORS[status] || STATUS_COLORS.CLOSED;
  return (
    <span style={{
      background: c.bg, color: c.color,
      borderRadius: 4, padding: "2px 8px",
      fontSize: 11, fontWeight: 600, whiteSpace: "nowrap",
    }}>
      {status.replace(/_/g, " ")}
    </span>
  );
}
