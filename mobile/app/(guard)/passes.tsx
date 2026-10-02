/**
 * Visitor passes, for the times the code is not to hand.
 *
 * Someone arrives saying "I'm here for 302" and cannot find the message their
 * host sent them. Expected lists everyone still due in, so the guard can match
 * the name and admit them from here — the same POST the Gate screen makes,
 * because it is the same decision.
 *
 * Entered is the shift log, capped server-side to the last 12 hours.
 */

import React, { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Screen } from '../../src/components/Screen';
import { Button, Card, ChipGroup, StatusPill } from '../../src/components/ui';
import { useApi } from '../../src/hooks/useApi';
import { api, errorMessage } from '../../src/lib/api';
import { GUARD_PASS_SCOPES } from '../../src/constants';
import { COLORS, PASS_STATUS, RADIUS, SPACING } from '../../src/theme/tokens';
import { TYPE } from '../../src/theme/type';
import { callNumber } from '../../src/utils/contact';
import { isValidNow, passTiming, type GuardPass } from '../../src/utils/passes';

type Scope = (typeof GUARD_PASS_SCOPES)[number]['value'];

const EMPTY_COPY: Record<Scope, { title: string; message: string }> = {
  expected: {
    title: 'No one expected',
    message: 'Every pass for this society has been used or has expired. New ones appear here as residents create them.',
  },
  entered: {
    title: 'No entries yet',
    message: 'Visitors admitted in the last 12 hours show up here.',
  },
  all: {
    title: 'No passes',
    message: 'No resident in this society has created a visitor pass yet.',
  },
};

export default function GuardPasses() {
  const [scope, setScope] = useState<Scope>('expected');

  const state = useApi<{ passes: GuardPass[] }>(
    (signal) => api.guard.passes({ scope, limit: '100' }, signal),
    [scope],
  );

  return (
    <Screen
      state={state}
      isEmpty={(d) => (d.passes ?? []).length === 0}
      empty={{ icon: 'people-outline', ...EMPTY_COPY[scope] }}
      header={<ChipGroup options={GUARD_PASS_SCOPES} value={scope} onChange={setScope} />}
    >
      {(data) => (
        <View style={s.list}>
          {(data.passes ?? []).map((pass) => (
            <PassRow key={pass.id} pass={pass} onAdmitted={state.refresh} />
          ))}
        </View>
      )}
    </Screen>
  );
}

function PassRow({ pass, onAdmitted }: { pass: GuardPass; onAdmitted: () => void }) {
  const [busy, setBusy] = useState(false);
  const admittable = isValidNow(pass);
  const unit = [pass.tower_name, pass.unit_number].filter(Boolean).join(' — ') || 'Unit not recorded';

  function confirmAdmit() {
    Alert.alert(
      `Let ${pass.visitor_name} in?`,
      `Visiting ${unit}. This marks pass ${pass.pass_code} as used — it cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Allow entry', onPress: () => void admit() },
      ],
    );
  }

  async function admit() {
    setBusy(true);
    try {
      await api.guard.usePass(pass.id);
    } catch (err) {
      Alert.alert('Could not admit this visitor', errorMessage(err));
    } finally {
      setBusy(false);
      // Either way the list is now stale — a success changed the row, a failure
      // means it had already changed somewhere else.
      onAdmitted();
    }
  }

  return (
    <Card padded={false}>
      <View style={s.head}>
        <View style={[s.icon, admittable && { backgroundColor: COLORS.successTint }]}>
          <Ionicons
            name={admittable ? 'walk-outline' : 'person-outline'}
            size={18}
            color={admittable ? COLORS.success : COLORS.textSecondary}
          />
        </View>
        <View style={s.flex}>
          <Text style={TYPE.rowTitle} numberOfLines={1}>
            {pass.visitor_name}
          </Text>
          <Text style={TYPE.rowMeta} numberOfLines={1}>
            {unit}
            {pass.resident_name ? ` · ${pass.resident_name}` : ''}
          </Text>
        </View>
        <StatusPill status={pass.status} map={PASS_STATUS} />
      </View>

      <View style={s.meta}>
        <MetaRow icon="key-outline" text={pass.pass_code} mono />
        <MetaRow icon="time-outline" text={passTiming(pass)} />
        {pass.purpose ? <MetaRow icon="clipboard-outline" text={pass.purpose} /> : null}
        {pass.vehicle ? <MetaRow icon="car-outline" text={pass.vehicle} /> : null}
      </View>

      {admittable || pass.visitor_phone ? (
        <View style={s.actions}>
          {pass.visitor_phone ? (
            <Button
              title="Call"
              icon="call-outline"
              variant="secondary"
              onPress={() => void callNumber(pass.visitor_phone)}
              style={s.flex}
            />
          ) : null}
          {admittable ? (
            <Button
              title="Allow entry"
              icon="enter-outline"
              onPress={confirmAdmit}
              loading={busy}
              style={s.flex}
            />
          ) : null}
        </View>
      ) : null}
    </Card>
  );
}

function MetaRow({
  icon,
  text,
  mono = false,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  text: string;
  mono?: boolean;
}) {
  return (
    <View style={s.metaRow}>
      <Ionicons name={icon} size={15} color={COLORS.textMuted} />
      <Text style={[TYPE.rowMeta, s.flex, mono && s.mono]} numberOfLines={1}>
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
    width: 36,
    height: 36,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.cardMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },

  meta: { paddingHorizontal: SPACING.lg, paddingBottom: SPACING.md, gap: SPACING.xs },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  mono: { fontWeight: '700', letterSpacing: 1.5, color: COLORS.primaryDark },

  actions: { flexDirection: 'row', gap: SPACING.sm, paddingHorizontal: SPACING.lg, paddingBottom: SPACING.lg },
});
