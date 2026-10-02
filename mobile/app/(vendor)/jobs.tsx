/**
 * Vendor jobs — the list, and the only place a vendor changes anything.
 *
 * The status button sends no target status. routes/vendor-portal.js derives the
 * next one from the current one (ASSIGNED → IN_PROGRESS → RESOLVED) and rejects
 * anything else, so the client's job is to show the right label and hand back a
 * clear message when the server says the ticket moved underneath it — which
 * happens whenever the society closes a job while the vendor has the list open.
 *
 * There is no CLOSED action: only the society closes a ticket.
 */

import React, { useEffect, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Screen } from '../../src/components/Screen';
import { Button, Card, ChipGroup, StatusPill } from '../../src/components/ui';
import { useApi } from '../../src/hooks/useApi';
import { api, errorMessage } from '../../src/lib/api';
import { CATEGORY_ICON, VENDOR_JOB_FILTERS, VENDOR_NEXT_ACTION } from '../../src/constants';
import { COLORS, PRIORITY, RADIUS, SPACING, TICKET_STATUS } from '../../src/theme/tokens';
import { TYPE } from '../../src/theme/type';
import { callNumber, messageOnWhatsApp } from '../../src/utils/contact';
import { formatRelative } from '../../src/utils/format';
import { jobLocation, type VendorJob } from '../../src/utils/jobs';

type Filter = (typeof VENDOR_JOB_FILTERS)[number]['value'];

const FILTER_VALUES = VENDOR_JOB_FILTERS.map((f) => f.value) as readonly string[];

export default function VendorJobs() {
  // The overview tab deep-links here with a filter already chosen. Anything not
  // in the list (a stale link, a hand-typed URL) is ignored rather than sent on
  // as a status the API would treat as "match nothing".
  const params = useLocalSearchParams<{ status?: string }>();
  const requested = FILTER_VALUES.includes(params.status ?? '') ? (params.status as Filter) : null;

  const [status, setStatus] = useState<Filter>(requested ?? 'ALL');

  // This is a tab, so it stays mounted: the second deep-link from Overview
  // changes the param while the initial useState value is long since fixed.
  // Without this the chips would keep showing whichever filter arrived first.
  useEffect(() => {
    if (requested) setStatus(requested);
  }, [requested]);

  const state = useApi<{ tickets: VendorJob[] }>(
    (signal) => api.vendorPortal.tickets({ status, limit: '100' }, signal),
    [status],
  );

  return (
    <Screen
      state={state}
      isEmpty={(d) => (d.tickets ?? []).length === 0}
      empty={{
        icon: 'construct-outline',
        title: status === 'ALL' ? 'No jobs yet' : 'Nothing with this status',
        message:
          status === 'ALL'
            ? 'Jobs appear here as soon as a society assigns a ticket to you.'
            : 'Try another filter to see the rest of your work.',
      }}
      header={<ChipGroup options={VENDOR_JOB_FILTERS} value={status} onChange={setStatus} />}
    >
      {(data) => (
        <View style={s.list}>
          {(data.tickets ?? []).map((job) => (
            <JobCard key={job.id} job={job} onAdvanced={state.refresh} />
          ))}
        </View>
      )}
    </Screen>
  );
}

function JobCard({ job, onAdvanced }: { job: VendorJob; onAdvanced: () => void }) {
  const [busy, setBusy] = useState(false);
  const action = VENDOR_NEXT_ACTION[job.status];
  const urgent = job.priority === 'URGENT';

  function confirmAdvance() {
    if (!action) return;
    Alert.alert(action.label, action.confirm, [
      { text: 'Cancel', style: 'cancel' },
      { text: action.label, onPress: () => void advance() },
    ]);
  }

  async function advance() {
    setBusy(true);
    try {
      await api.vendorPortal.updateStatus(job.id);
      onAdvanced();
    } catch (err) {
      Alert.alert('Could not update this job', errorMessage(err));
      // Refresh regardless: a 409 means the ticket already moved, so the list on
      // screen is the stale thing and leaving it would invite a second failed tap.
      onAdvanced();
    } finally {
      setBusy(false);
    }
  }

  async function handleCall() {
    if (!(await callNumber(job.resident_whatsapp))) {
      Alert.alert('No number on file', 'This resident has no phone number recorded on the ticket.');
    }
  }

  async function handleWhatsApp() {
    const ref = job.ticket_id ?? `#${job.id}`;
    const opened = await messageOnWhatsApp(
      job.resident_whatsapp,
      `Hello, regarding your ${job.category.toLowerCase()} complaint ${ref} — `,
    );
    if (!opened) {
      Alert.alert('No number on file', 'This resident has no WhatsApp number recorded on the ticket.');
    }
  }

  return (
    <Card padded={false}>
      <View style={s.head}>
        <View style={[s.icon, urgent && { backgroundColor: COLORS.dangerTint }]}>
          <Ionicons
            name={(CATEGORY_ICON[job.category] ?? 'help-circle-outline') as never}
            size={19}
            color={urgent ? COLORS.danger : COLORS.textSecondary}
          />
        </View>
        <View style={s.flex}>
          <Text style={TYPE.rowTitle} numberOfLines={1}>
            {job.category}
          </Text>
          <Text style={TYPE.caption} numberOfLines={1}>
            {job.ticket_id ?? `#${job.id}`} · raised {formatRelative(job.created_at)}
          </Text>
        </View>
        <StatusPill status={job.status} map={TICKET_STATUS} />
      </View>

      {job.description ? (
        <Text style={[TYPE.body, s.description]} numberOfLines={5}>
          {job.description}
        </Text>
      ) : null}

      <View style={s.meta}>
        {urgent ? <StatusPill status="URGENT" map={PRIORITY} style={s.urgentPill} /> : null}
        <MetaRow icon="business-outline" text={job.society_name ?? 'Society'} />
        <MetaRow icon="location-outline" text={jobLocation(job)} />
        <MetaRow icon="person-outline" text={job.resident_name ?? 'Resident'} />
      </View>

      {/* Contact is always available — a vendor may need the resident before,
          during or after the job, including on one the society already closed. */}
      <View style={s.actions}>
        <Button title="Call" icon="call-outline" variant="secondary" onPress={handleCall} style={s.flex} />
        <Button
          title="WhatsApp"
          icon="logo-whatsapp"
          variant="secondary"
          onPress={handleWhatsApp}
          style={s.flex}
        />
      </View>

      {action ? (
        <View style={s.advance}>
          <Button
            title={action.label}
            icon={action.icon as never}
            onPress={confirmAdvance}
            loading={busy}
            fullWidth
          />
        </View>
      ) : null}
    </Card>
  );
}

function MetaRow({ icon, text }: { icon: keyof typeof Ionicons.glyphMap; text: string }) {
  return (
    <View style={s.metaRow}>
      <Ionicons name={icon} size={15} color={COLORS.textMuted} />
      <Text style={[TYPE.rowMeta, s.flex]} numberOfLines={1}>
        {text}
      </Text>
    </View>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  list: { gap: SPACING.md },

  head: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, padding: SPACING.lg, paddingBottom: SPACING.md },
  icon: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.cardMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },

  description: { paddingHorizontal: SPACING.lg },

  meta: { padding: SPACING.lg, paddingBottom: SPACING.md, gap: SPACING.xs },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  urgentPill: { marginBottom: SPACING.xs },

  actions: { flexDirection: 'row', gap: SPACING.sm, paddingHorizontal: SPACING.lg },
  advance: { padding: SPACING.lg, paddingTop: SPACING.md },
});
