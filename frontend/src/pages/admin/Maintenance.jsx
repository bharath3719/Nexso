/**
 * Maintenance.jsx (Nexso Admin)
 * ──────────────────────────────
 * Maintenance dues for any one society, for support calls and for societies
 * that haven't taken over their own billing: switch collection on or off, set
 * the UPI ID, generate dues, send reminders, mark a due paid or waived.
 * The expense sheet, month closure and arrears tooling stay with the secretary.
 */

import * as React from "react";
import { useNavigate } from "react-router-dom";
import { Building2, Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Combobox } from "@/components/blocks/Combobox";
import { EmptyState } from "@/components/blocks/EmptyState";
import { MonthPicker } from "@/components/blocks/MonthPicker";
import { PageHeader } from "@/components/blocks/PageHeader";
import { SimpleSelect } from "@/components/blocks/SimpleSelect";
import { api } from "@/services/api";
import { formatMonth } from "@/utils/formatDate";
import {
  currentMonth, Toast, StatsGrid, DuesTable, STATUS_FILTER_OPTIONS,
  useShowToast, ErrorBanner, MaintenanceConfigBar, GenerateDuesButtons, updateDue,
} from "@/components/maintenance/MaintenanceShared";
import { UpiSetupModal } from "@/components/maintenance/UpiSetupModal";

export function MaintenancePage() {
  const navigate = useNavigate();
  const [societies, setSocieties]   = React.useState([]);
  const [societyId, setSocietyId]   = React.useState(null);
  const [month,     setMonth]       = React.useState(currentMonth());
  const [dues,      setDues]        = React.useState([]);
  const [stats,     setStats]       = React.useState(null);
  const [socConfig, setSocConfig]   = React.useState({ maintenance_enabled: true, maintenance_upi_id: "" });
  const [loading,   setLoading]     = React.useState(false);
  const [loadingSoc, setLoadingSoc] = React.useState(true);
  const [error,     setError]       = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("ALL");
  const [showUpi,   setShowUpi]     = React.useState(false);
  const [savingCfg, setSavingCfg]   = React.useState(false);
  const [generating, setGenerating] = React.useState(false);
  const [reminding,  setReminding]  = React.useState(false);

  const [toast, showToast] = useShowToast();

  // ── Society list ──────────────────────────────────────────────────────────

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await api.onboarding.list();
        const socs = data.societies || [];
        if (cancelled) return;
        setSocieties(socs);
        if (socs.length) setSocietyId(socs[0].id);
      } catch {
        if (!cancelled) setError("Failed to load societies.");
      } finally {
        if (!cancelled) setLoadingSoc(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  // ── Dues for the chosen society / month / status ──────────────────────────

  // Switching society or month quickly can resolve out of order; only the
  // latest request may write state.
  const requestId = React.useRef(0);

  const loadDues = React.useCallback(async () => {
    if (!societyId) return;
    const id = ++requestId.current;
    setLoading(true);
    setError("");
    try {
      const params = { societyId, month };
      if (statusFilter !== "ALL") params.status = statusFilter;
      const data = await api.maintenance.list(params);
      if (id !== requestId.current) return;
      setDues(data.dues || []);
      setStats(data.stats || null);
    } catch {
      if (id === requestId.current) setError("Failed to load maintenance data.");
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [societyId, month, statusFilter]);

  React.useEffect(() => { loadDues(); }, [loadDues]);

  React.useEffect(() => {
    if (!societyId) return;
    let cancelled = false;
    api.maintenance.getSociety(societyId)
      .then((data) => { if (!cancelled && data.society) setSocConfig(data.society); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [societyId]);

  const pickSociety = (id) => {
    if (id === societyId) return;
    setSocietyId(id);
    setDues([]);
    setStats(null);
  };

  // ── Settings ──────────────────────────────────────────────────────────────

  const toggleFeature = async (checked) => {
    if (!societyId) return;
    setSavingCfg(true);
    try {
      const data = await api.maintenance.patchSociety(societyId, { maintenance_enabled: checked });
      setSocConfig((c) => ({ ...c, maintenance_enabled: data.society.maintenance_enabled }));
      showToast(checked ? "Maintenance enabled." : "Maintenance disabled.");
    } catch {
      showToast("Failed to update.");
    } finally {
      setSavingCfg(false);
    }
  };

  const saveUpi = async (payload) => {
    if (!societyId) return;
    setSavingCfg(true);
    try {
      const data = await api.maintenance.patchSociety(societyId, payload);
      setSocConfig((c) => ({ ...c, ...data.society }));
      setShowUpi(false);
      showToast(payload.maintenance_upi_id ? "UPI ID saved ✓" : "UPI ID removed.");
    } catch (err) {
      showToast(err?.data?.message || "Failed to save UPI ID.");
    } finally {
      setSavingCfg(false);
    }
  };

  // ── Actions ───────────────────────────────────────────────────────────────

  const handleGenerate = async () => {
    if (!societyId) return;
    setGenerating(true);
    try {
      const data = await api.maintenance.generate(societyId, month);
      showToast(`Generated ${data.created} dues for ${formatMonth(month)}${data.skipped ? ` (${data.skipped} already existed)` : ""}.`);
      await loadDues();
    } catch {
      showToast("Failed to generate dues.");
    } finally {
      setGenerating(false);
    }
  };

  const handleRemind = async () => {
    if (!societyId) return;
    setReminding(true);
    try {
      const data = await api.maintenance.sendReminders(societyId, month);
      if (data.total === 0) {
        showToast("No reminders due yet (dues must be within 7 days of due date).");
      } else {
        showToast(`Sent ${data.sent} WhatsApp reminders${data.failed ? ` (${data.failed} failed)` : ""}.`);
      }
      await loadDues();
    } catch {
      showToast("Failed to send reminders.");
    } finally {
      setReminding(false);
    }
  };

  const handleUpdate = React.useCallback(
    (id, payload) => updateDue({ updateFn: api.maintenance.updateDue, id, payload, setDues, setStats, showToast }),
    [showToast],
  );

  // ── Render ────────────────────────────────────────────────────────────────

  const isOff = !socConfig.maintenance_enabled;
  const societyOptions = React.useMemo(() => [{
    options: societies.map((s) => ({
      value: s.id,
      label: s.name,
      description: s.building_id || undefined,
    })),
  }], [societies]);

  const header = (
    <PageHeader
      title="Maintenance"
      description="Dues for any one society. For support cases: the secretary owns routine billing, the expense sheet and month closure."
    />
  );

  if (loadingSoc) {
    return (
      <div className="@container/page mx-auto flex w-full max-w-7xl flex-col gap-6">
        {header}
        <Skeleton className="h-10 w-72" />
        <Skeleton className="h-24 w-full rounded-xl" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  if (societies.length === 0) {
    return (
      <div className="@container/page mx-auto flex w-full max-w-7xl flex-col gap-6">
        {header}
        <ErrorBanner error={error} />
        {!error && (
          <Card className="py-0">
            <EmptyState
              icon={Building2}
              title="No societies yet"
              action={
                <Button onClick={() => navigate("/onboarding/new")}>
                  <Plus aria-hidden="true" />
                  Add society
                </Button>
              }
            >
              Onboard a society first; its dues show up here.
            </EmptyState>
          </Card>
        )}
      </div>
    );
  }

  return (
    <div className="@container/page mx-auto flex w-full max-w-7xl flex-col gap-6">
      {header}

      <div className="flex flex-wrap items-end gap-3">
        <div className="grid w-full gap-1.5 @lg/page:w-80">
          <label htmlFor="maint-society" className="text-xs font-medium text-muted-foreground">Society</label>
          <Combobox
            id="maint-society"
            value={societyId}
            onValueChange={pickSociety}
            groups={societyOptions}
            placeholder="Select a society…"
            searchPlaceholder="Search societies…"
            emptyText="No society matches."
          />
        </div>
      </div>

      <ErrorBanner error={error} />

      <MaintenanceConfigBar
        enabled={socConfig.maintenance_enabled}
        isOff={isOff}
        offText="Off for this society. Residents get no dues or reminders."
        onText="On. Dues are tracked and residents reminded."
        savingCfg={savingCfg}
        upiId={socConfig.maintenance_upi_id}
        onToggle={toggleFeature}
        onEditUpi={() => setShowUpi(true)}
      />

      <div className="flex flex-wrap items-center gap-2">
        <MonthPicker value={month} onChange={setMonth} className="h-8" />
        <SimpleSelect
          value={statusFilter}
          onValueChange={setStatusFilter}
          options={STATUS_FILTER_OPTIONS}
          size="sm"
          aria-label="Filter by status"
          className="w-48"
        />
        <div className="flex flex-wrap gap-2 @4xl/page:ml-auto">
          <GenerateDuesButtons
            generating={generating}
            reminding={reminding}
            isOff={isOff}
            dues={dues}
            onGenerate={handleGenerate}
            onRemind={handleRemind}
            generateTitle={isOff ? "Turn on maintenance collection first" : "Create dues for every resident with an amount set"}
          />
        </div>
      </div>

      <StatsGrid stats={stats} />

      <DuesTable
        loading={loading}
        dues={dues}
        emptyMsg={isOff
          ? "Maintenance collection is turned off for this society."
          : `No dues for ${formatMonth(month)} yet. Click Generate dues to create them.`}
        onUpdate={handleUpdate}
      />

      {showUpi && (
        <UpiSetupModal
          currentUpiId={socConfig.maintenance_upi_id || ""}
          societyName={socConfig.name || ""}
          allowPayeeName={false}
          saving={savingCfg}
          onSave={saveUpi}
          onClose={() => setShowUpi(false)}
        />
      )}

      <Toast msg={toast} />
    </div>
  );
}
