/**
 * ResidentAnnouncements.jsx
 * ──────────────────────────
 * The society notice board, read-only. Pinned posts first, then urgent ones,
 * then the rest, newest first within each.
 */

import * as React from "react";
import { Megaphone } from "lucide-react";

import { Card } from "@/components/ui/card";
import { AnnouncementCard, AnnouncementListSkeleton } from "@/components/blocks/AnnouncementCard";
import { EmptyState } from "@/components/blocks/EmptyState";
import { PageHeader } from "@/components/blocks/PageHeader";
import { ErrorBanner, getErrMsg } from "@/components/shared/ErrorBanner";
import { api } from "@/services/api";

export function ResidentAnnouncements() {
  const [announcements, setAnnouncements] = React.useState([]);
  const [loading, setLoading]             = React.useState(true);
  const [error, setError]                 = React.useState("");

  const load = React.useCallback(() => {
    setLoading(true);
    setError("");
    api.resident.announcements()
      .then((d) => setAnnouncements(d.announcements || []))
      .catch((e) => setError(getErrMsg(e, "Failed to load announcements.")))
      .finally(() => setLoading(false));
  }, []);

  React.useEffect(() => { load(); }, [load]);

  const ordered = React.useMemo(() => {
    const pinned  = announcements.filter((a) => a.pinned);
    const urgent  = announcements.filter((a) => !a.pinned && a.priority === "URGENT");
    const regular = announcements.filter((a) => !a.pinned && a.priority !== "URGENT");
    return [...pinned, ...urgent, ...regular];
  }, [announcements]);

  return (
    <div className="nx-ui @container/page mx-auto flex w-full max-w-4xl flex-col gap-6">
      <PageHeader title="Announcements" description="Official notices from your society secretary." />

      <ErrorBanner message={error} onRetry={load} />

      {loading && announcements.length === 0 ? (
        <AnnouncementListSkeleton />
      ) : ordered.length === 0 ? (
        !error && (
          <Card className="py-0">
            <EmptyState icon={Megaphone} title="No announcements yet">
              When your secretary posts a notice, it shows up here.
            </EmptyState>
          </Card>
        )
      ) : (
        <div className="flex flex-col gap-3">
          <p className="text-sm text-muted-foreground tabular-nums">
            {ordered.length} {ordered.length === 1 ? "notice" : "notices"}
          </p>
          {ordered.map((a) => <AnnouncementCard key={a.id} ann={a} />)}
        </div>
      )}
    </div>
  );
}
