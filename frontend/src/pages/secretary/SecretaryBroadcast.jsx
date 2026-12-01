/**
 * SecretaryBroadcast.jsx
 * ───────────────────────
 * Two ways to message residents on WhatsApp:
 *  - Emergency alert: every resident, plus a pinned urgent notice in the portal.
 *  - Broadcast: all residents, overdue payers, or one tower.
 * Below them, the history of what was sent.
 */

import * as React from "react";
import {
  ArrowUpDown, CircleCheck, Droplets, Flame, LoaderCircle, Megaphone, Send, ShieldAlert, Siren, Users, Zap,
} from "lucide-react";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useConfirm } from "@/components/blocks/ConfirmDialog";
import { EmptyState } from "@/components/blocks/EmptyState";
import { FormError } from "@/components/blocks/Field";
import { PageHeader } from "@/components/blocks/PageHeader";
import { SimpleSelect } from "@/components/blocks/SimpleSelect";
import { getErrMsg } from "@/components/shared/ErrorBanner";
import { api } from "@/services/api";
import { formatDateTime } from "@/utils/formatDate";

// ── Emergency templates ─────────────────────────────────────────────────────

const EMERGENCY_TEMPLATES = [
  {
    key: "water_cut", icon: Droplets, label: "Water cut", title: "Water Cut Notice",
    message: "Notice: Water supply will be interrupted today for maintenance work. Please store water in advance. Supply will be restored as soon as possible.\n\n— Society Secretary",
  },
  {
    key: "power_outage", icon: Zap, label: "Power outage", title: "Power Outage Notice",
    message: "Notice: Power supply will be interrupted today for maintenance. Generator backup will cover common areas and lifts.\n\n— Society Secretary",
  },
  {
    key: "fire_drill", icon: Flame, label: "Fire drill", title: "Fire Drill Today",
    message: "Reminder: A fire drill is scheduled for today. Please cooperate with all evacuation procedures and follow security staff instructions.\n\n— Society Secretary",
  },
  {
    key: "security", icon: ShieldAlert, label: "Security alert", title: "Security Alert",
    message: "ALERT: Please be vigilant. Lock all doors and windows and report any suspicious activity to the security desk immediately.\n\n— Society Secretary",
  },
  {
    key: "lift", icon: ArrowUpDown, label: "Lift down", title: "Lift Under Maintenance",
    message: "Notice: The lift is currently under maintenance and is not in service. We apologise for the inconvenience.\n\n— Society Secretary",
  },
  {
    key: "custom", icon: Megaphone, label: "Write my own", title: "Emergency Notice", message: "",
  },
];

const TARGET_OPTIONS = [
  { key: "ALL",     label: "All residents" },
  { key: "OVERDUE", label: "Overdue payers" },
  { key: "TOWER",   label: "One tower" },
];
const TARGET_ROW_LABELS = { ALL: "All residents", OVERDUE: "Overdue payers", TOWER: "By tower" };

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

// ── Pieces ──────────────────────────────────────────────────────────────────

function SuccessNote({ children }) {
  return (
    <div role="status" className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
      <CircleCheck className="mt-0.5 size-4 shrink-0 text-emerald-600" aria-hidden="true" />
      <p>{children}</p>
    </div>
  );
}

/** A row of mutually exclusive pill buttons (a radio group that looks like chips). */
function ChoiceChips({ label, options, value, onChange, tone = "navy", disabled }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => {
        const active = value === o.key;
        const Icon = o.icon;
        return (
          <button
            key={o.key}
            type="button"
            role="radio"
            aria-checked={active}
            disabled={disabled}
            onClick={() => onChange(o.key)}
            className={cn(
              "inline-flex h-9 items-center gap-2 rounded-full border px-3.5 text-sm font-medium transition-colors outline-none",
              "focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50",
              !active && "bg-card text-foreground/80 hover:bg-muted",
              active && tone === "navy" && "border-brand-navy bg-brand-navy text-white",
              active && tone === "rose" && "border-rose-600 bg-rose-600 text-white",
            )}
          >
            {Icon && <Icon className={cn("size-4", active ? "text-current" : "text-muted-foreground")} aria-hidden="true" />}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

function HistoryRow({ b }) {
  return (
    <li className="flex gap-3 px-5 py-4 sm:px-6">
      <span
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-full",
          b.is_emergency ? "bg-rose-50 text-rose-600" : "bg-brand-navy/8 text-brand-navy",
        )}
        aria-hidden="true"
      >
        {b.is_emergency ? <Siren className="size-4" /> : <Megaphone className="size-4" />}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
          {b.is_emergency && (
            <span className="rounded-full bg-rose-50 px-2 py-0.5 font-semibold text-rose-700 ring-1 ring-rose-600/20 ring-inset">
              Emergency
            </span>
          )}
          <span className="font-medium text-foreground/80">{TARGET_ROW_LABELS[b.target_type] || b.target_type}</span>
          <span aria-hidden="true">·</span>
          <span>{formatDateTime(b.created_at)}</span>
        </div>
        <p className="mt-1 line-clamp-3 text-sm whitespace-pre-line text-foreground/80">{b.message}</p>
      </div>
      <div className="shrink-0 text-right">
        <p className="text-lg leading-none font-semibold text-foreground tabular-nums">{b.sent_count}</p>
        <p className="mt-1 text-xs text-muted-foreground tabular-nums">of {b.recipient_count} sent</p>
      </div>
    </li>
  );
}

// ── Page ────────────────────────────────────────────────────────────────────

export function SecretaryBroadcast() {
  // Emergency
  const [emergencyTemplate, setEmergencyTemplate] = React.useState(null);
  const [emergencyMsg,      setEmergencyMsg]      = React.useState("");
  const [emergencySending,  setEmergencySending]  = React.useState(false);
  const [emergencyResult,   setEmergencyResult]   = React.useState(null);
  const [emergencyError,    setEmergencyError]    = React.useState("");

  // Broadcast
  const [broadcastTarget,  setBroadcastTarget]  = React.useState("ALL");
  const [towers,           setTowers]           = React.useState([]);
  const [selectedTower,    setSelectedTower]    = React.useState("");
  const [broadcastMsg,     setBroadcastMsg]     = React.useState("");
  const [previewCount,     setPreviewCount]     = React.useState(null);
  const [previewLoading,   setPreviewLoading]   = React.useState(false);
  const [broadcastSending, setBroadcastSending] = React.useState(false);
  const [broadcastResult,  setBroadcastResult]  = React.useState(null);
  const [broadcastError,   setBroadcastError]   = React.useState("");

  // History
  const [history,        setHistory]        = React.useState([]);
  const [historyLoading, setHistoryLoading] = React.useState(true);

  const [confirm, confirmDialog] = useConfirm();
  const emergencyMsgRef = React.useRef(null);

  const loadHistory = React.useCallback(() => {
    setHistoryLoading(true);
    api.secretary.broadcasts()
      .then((d) => setHistory(d.broadcasts || []))
      .catch(() => {})
      .finally(() => setHistoryLoading(false));
  }, []);

  React.useEffect(() => {
    api.secretary.towers()
      .then((d) => setTowers(d.towers || []))
      .catch(() => {});
    loadHistory();
  }, [loadHistory]);

  // Debounced recipient count whenever the target or tower changes.
  React.useEffect(() => {
    if (broadcastTarget === "TOWER" && !selectedTower) {
      setPreviewCount(null);
      setPreviewLoading(false);
      return undefined;
    }
    setPreviewCount(null);
    setPreviewLoading(true);
    let live = true;
    const timer = setTimeout(() => {
      api.secretary.broadcastPreview(broadcastTarget, selectedTower || undefined)
        .then((d) => live && setPreviewCount(d.count))
        .catch(() => live && setPreviewCount(null))
        .finally(() => live && setPreviewLoading(false));
    }, 400);
    return () => { live = false; clearTimeout(timer); };
  }, [broadcastTarget, selectedTower]);

  // ── Emergency ─────────────────────────────────────────────────────────────

  function handlePickTemplate(key) {
    const tpl = EMERGENCY_TEMPLATES.find((t) => t.key === key);
    setEmergencyTemplate(key);
    setEmergencyMsg(tpl.message);
    setEmergencyResult(null);
    setEmergencyError("");
    requestAnimationFrame(() => emergencyMsgRef.current?.focus());
  }

  function cancelEmergency() {
    setEmergencyTemplate(null);
    setEmergencyMsg("");
    setEmergencyError("");
  }

  async function handleEmergencySend() {
    if (!emergencyMsg.trim()) { setEmergencyError("Message cannot be empty."); return; }
    const tpl = EMERGENCY_TEMPLATES.find((t) => t.key === emergencyTemplate);
    const title = tpl?.title || "Emergency Notice";
    const ok = await confirm({
      title: "Send an emergency alert to every resident?",
      description: "This sends a WhatsApp message to all residents and pins an urgent notice in the resident portal. It can't be recalled.",
      confirmText: "Send alert",
      destructive: true,
    });
    if (!ok) return;

    setEmergencySending(true);
    setEmergencyError("");
    setEmergencyResult(null);
    try {
      const d = await api.secretary.emergencyAlert({ message: emergencyMsg.trim(), title });
      setEmergencyResult(d);
      setEmergencyTemplate(null);
      setEmergencyMsg("");
      loadHistory();
    } catch (err) {
      setEmergencyError(getErrMsg(err, "Failed to send emergency alert."));
    } finally {
      setEmergencySending(false);
    }
  }

  // ── Broadcast ─────────────────────────────────────────────────────────────

  async function handleBroadcastSend() {
    if (!broadcastMsg.trim()) { setBroadcastError("Message cannot be empty."); return; }
    if (broadcastTarget === "TOWER" && !selectedTower) { setBroadcastError("Please select a tower."); return; }
    const recipients = previewCount !== null ? plural(previewCount, "resident") : "the selected residents";
    const ok = await confirm({
      title: `Send this message to ${recipients}?`,
      description: "It goes out on WhatsApp straight away.",
      confirmText: "Send",
    });
    if (!ok) return;

    setBroadcastSending(true);
    setBroadcastError("");
    setBroadcastResult(null);
    try {
      const d = await api.secretary.broadcast({
        message: broadcastMsg.trim(),
        target: broadcastTarget,
        tower_id: broadcastTarget === "TOWER" ? selectedTower : undefined,
      });
      setBroadcastResult(d);
      setBroadcastMsg("");
      loadHistory();
    } catch (err) {
      setBroadcastError(getErrMsg(err, "Failed to send broadcast."));
    } finally {
      setBroadcastSending(false);
    }
  }

  const towerOptions = towers.map((t) => ({ value: String(t.id), label: t.name }));
  const canSend = !broadcastSending && broadcastMsg.trim() && !(broadcastTarget === "TOWER" && !selectedTower);

  return (
    <div className="nx-ui @container/page mx-auto flex w-full max-w-3xl flex-col gap-6">
      <PageHeader title="Broadcast & alerts" description="Send WhatsApp messages to your residents." />

      {/* ── Emergency alert ───────────────────────────────────────────────── */}
      <Card className="gap-0 overflow-hidden border-rose-200 py-0">
        <CardHeader className="flex flex-row items-start gap-3 border-b border-rose-100 bg-rose-50/70 px-5 py-4 sm:px-6">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-rose-600 text-white" aria-hidden="true">
            <Siren className="size-4" />
          </span>
          <div className="grid gap-1">
            <CardTitle className="text-base text-rose-900">Emergency alert</CardTitle>
            <CardDescription className="text-rose-800/80">
              Goes to every resident on WhatsApp straight away, and pins an urgent notice in their portal.
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="grid gap-4 px-5 py-5 sm:px-6">
          {emergencyResult && (
            <SuccessNote>
              Alert sent to {emergencyResult.sent} of {emergencyResult.total} residents. A pinned announcement was created.
            </SuccessNote>
          )}

          <div className="grid gap-2">
            <p className="text-sm font-medium text-foreground/90">Start from a template</p>
            <ChoiceChips
              label="Emergency template"
              options={EMERGENCY_TEMPLATES}
              value={emergencyTemplate}
              onChange={handlePickTemplate}
              tone="rose"
              disabled={emergencySending}
            />
          </div>

          {emergencyTemplate !== null && (
            <>
              <div className="grid gap-2">
                <Label htmlFor="emergency-msg">Message</Label>
                <Textarea
                  id="emergency-msg"
                  ref={emergencyMsgRef}
                  value={emergencyMsg}
                  onChange={(e) => setEmergencyMsg(e.target.value)}
                  rows={5}
                  className="min-h-28 focus-visible:border-rose-400 focus-visible:ring-rose-500/20"
                  placeholder="Describe what's happening and what residents should do."
                  disabled={emergencySending}
                />
                <p className="text-xs text-muted-foreground">Edit the template as needed before sending.</p>
              </div>

              <FormError message={emergencyError} />

              <div className="flex flex-wrap gap-2">
                <Button variant="destructive" onClick={handleEmergencySend} disabled={emergencySending || !emergencyMsg.trim()}>
                  {emergencySending ? <LoaderCircle className="animate-spin" /> : <Siren aria-hidden="true" />}
                  {emergencySending ? "Sending…" : "Send emergency alert"}
                </Button>
                <Button variant="outline" onClick={cancelEmergency} disabled={emergencySending}>Cancel</Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* ── Broadcast ─────────────────────────────────────────────────────── */}
      <Card className="gap-0 overflow-hidden py-0">
        <CardHeader className="flex flex-row items-start gap-3 border-b px-5 py-4 sm:px-6">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-navy text-brand-yellow" aria-hidden="true">
            <Megaphone className="size-4" />
          </span>
          <div className="grid gap-1">
            <CardTitle className="text-base">Broadcast message</CardTitle>
            <CardDescription>Send a WhatsApp message to a group of residents.</CardDescription>
          </div>
        </CardHeader>
        <CardContent className="grid gap-5 px-5 py-5 sm:px-6">
          <div className="grid gap-2">
            <p className="text-sm font-medium text-foreground/90">Send to</p>
            <ChoiceChips
              label="Recipients"
              options={TARGET_OPTIONS}
              value={broadcastTarget}
              onChange={(k) => { setBroadcastTarget(k); setBroadcastResult(null); setBroadcastError(""); }}
              disabled={broadcastSending}
            />
            {broadcastTarget === "TOWER" && (
              <SimpleSelect
                value={selectedTower}
                onValueChange={setSelectedTower}
                options={towerOptions}
                placeholder="Select a tower…"
                aria-label="Tower"
                className="mt-1 sm:max-w-xs"
                disabled={broadcastSending}
              />
            )}
            <p className="flex items-center gap-1.5 text-sm text-muted-foreground" aria-live="polite">
              <Users className="size-4" aria-hidden="true" />
              {previewLoading
                ? "Counting recipients…"
                : previewCount !== null
                  ? <span><strong className="font-semibold text-foreground tabular-nums">{previewCount}</strong> {previewCount === 1 ? "resident" : "residents"} will receive this message</span>
                  : broadcastTarget === "TOWER" ? "Pick a tower to see how many residents it reaches." : "Couldn't count recipients."}
            </p>
          </div>

          <div className="grid gap-2">
            <div className="flex items-baseline justify-between">
              <Label htmlFor="broadcast-msg">Message</Label>
              <span className="text-xs text-muted-foreground tabular-nums">{broadcastMsg.length} characters</span>
            </div>
            <Textarea
              id="broadcast-msg"
              value={broadcastMsg}
              onChange={(e) => setBroadcastMsg(e.target.value)}
              rows={5}
              className="min-h-28"
              placeholder="Type your message here…"
              disabled={broadcastSending}
            />
          </div>

          <FormError message={broadcastError} />
          {broadcastResult && (
            <SuccessNote>Message sent to {broadcastResult.sent} of {broadcastResult.total} residents.</SuccessNote>
          )}

          <div>
            <Button onClick={handleBroadcastSend} disabled={!canSend}>
              {broadcastSending ? <LoaderCircle className="animate-spin" /> : <Send aria-hidden="true" />}
              {broadcastSending
                ? "Sending…"
                : previewCount !== null ? `Send to ${plural(previewCount, "resident")}` : "Send"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* ── History ───────────────────────────────────────────────────────── */}
      <Card className="gap-0 overflow-hidden py-0">
        <CardHeader className="border-b px-5 py-4 sm:px-6">
          <CardTitle className="text-base">History</CardTitle>
          <CardDescription>The last 20 broadcasts and alerts.</CardDescription>
        </CardHeader>
        {historyLoading && history.length === 0 ? (
          <div className="divide-y">
            {Array.from({ length: 3 }, (_, i) => (
              <div key={i} className="flex gap-3 px-6 py-4">
                <Skeleton className="size-9 rounded-full" />
                <div className="flex-1 space-y-2"><Skeleton className="h-3 w-40" /><Skeleton className="h-4 w-full" /></div>
              </div>
            ))}
          </div>
        ) : history.length === 0 ? (
          <EmptyState icon={Send} title="Nothing sent yet" className="py-10">
            Your broadcasts and alerts will be listed here.
          </EmptyState>
        ) : (
          <ul className="divide-y">{history.map((b) => <HistoryRow key={b.id} b={b} />)}</ul>
        )}
      </Card>

      {confirmDialog}
    </div>
  );
}
