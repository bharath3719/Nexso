import React from "react";
import { Icon } from "@fluentui/react";
import "../../styles/DashboardShared.css";

// The hook moved to src/hooks so migrated (non-Fluent) pages can use it without
// importing this Fluent module. Re-exported here for the unmigrated dashboards.
export { useDashboardData } from "../../hooks/useDashboardData.js";

export function PortalStatCard({ icon, iconBg, value, label, onClick }) {
  return (
    <div
      className={`portalStatCard${onClick ? " portalStatCard--clickable" : ""}`}
      onClick={onClick}
    >
      <div className="portalStatCard__iconWrap" style={{ background: iconBg }}>
        <Icon iconName={icon} />
      </div>
      <div className="portalStatCard__body">
        <div className="portalStatCard__value">{value ?? "—"}</div>
        <div className="portalStatCard__label">{label}</div>
      </div>
    </div>
  );
}
