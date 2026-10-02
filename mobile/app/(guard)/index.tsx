/**
 * The gate.
 *
 * One question, asked dozens of times a shift: does this person get in? So the
 * code field is the first thing on screen and the answer is a single card with
 * one button on it.
 *
 * Two states the backend distinguishes and this screen must not blur together:
 *
 *   • `pass` exists but `usable` is false — a real pass that cannot be used
 *     right now (used already, expired, revoked, or its window has not opened).
 *     The guard needs to know WHICH, because "come back at 6pm" and "this was
 *     revoked" are different conversations.
 *   • no pass at all — a 404, meaning no such code in this society.
 *
 * Marking used is deliberately a distinct second tap after verifying. Merging
 * them would burn the pass on a lookup the guard only meant as a check.
 */

import React, { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { ScreenScroll } from '../../src/components/Screen';
import { Button, Card, ErrorNotice, InfoRow, StatusPill } from '../../src/components/ui';
import { useApi } from '../../src/hooks/useApi';
import { api, errorMessage } from '../../src/lib/api';
import { useSession } from '../../src/lib/auth';
import { COLORS, PASS_STATUS, RADIUS, SPACING } from '../../src/theme/tokens';
import { TYPE } from '../../src/theme/type';
import { callNumber } from '../../src/utils/contact';
import { formatDateTime } from '../../src/utils/format';
import type { GuardPass } from '../../src/utils/passes';
import { passUnusableReason } from '../../src/utils/passes';

type Summary = { validNow: number; expectedLater: number; enteredRecently: number; recentHours: number };
type Verified = { pass: GuardPass; usable: boolean };

export default function Gate() {
  const session = useSession();
  const inputRef = useRef<TextInput>(null);

  const [code, setCode] = useState('');
  const [result, setResult] = useState<Verified | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [admitting, setAdmitting] = useState(false);
  const [admitted, setAdmitted] = useState(false);

  const summary = useApi<Summary>((signal) => api.guard.summary(signal), []);

  function reset() {
    setCode('');
    setResult(null);
    setError(null);
    setAdmitted(false);
    inputRef.current?.focus();
  }

  async function handleVerify() {
    const trimmed = code.trim().toUpperCase();
    if (!trimmed || verifying) return;

    setVerifying(true);
    setError(null);
    setResult(null);
    setAdmitted(false);
    try {
      setResult(await api.guard.verify(trimmed));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setVerifying(false);
    }
  }

  async function handleAdmit() {
    if (!result?.pass?.id) return;
    setAdmitting(true);
    setError(null);
    try {
      await api.guard.usePass(result.pass.id);
      setAdmitted(true);
      setResult((r) => (r ? { pass: { ...r.pass, status: 'USED' }, usable: false } : r));
      void summary.refresh();
    } catch (err) {
      // Almost always 409 pass_not_usable — someone at another gate admitted the
      // same visitor, or the window closed between the lookup and the tap.
      setError(errorMessage(err));
    } finally {
      setAdmitting(false);
    }
  }

  const pass = result?.pass ?? null;
  const usable = Boolean(result?.usable) && !admitted;

  return (
    <SafeAreaView style={s.safe} edges={['top']}>
      <ScreenScroll keyboardAware refreshing={summary.refreshing} onRefresh={summary.refresh}>
        <View style={s.header}>
          <View style={s.headerText}>
            <Text style={TYPE.pageTitle}>Gate</Text>
            <Text style={TYPE.pageSubtitle} numberOfLines={1}>
              {session.societyName ?? 'Your society'}
            </Text>
          </View>
          <View style={s.badge}>
            <Ionicons name="shield-checkmark" size={22} color={COLORS.primary} />
          </View>
        </View>

        {/* Code entry */}
        <Card>
          <Text style={TYPE.overline}>Visitor pass code</Text>
          <TextInput
            ref={inputRef}
            value={code}
            // Uppercased as the guard types rather than only on submit, so what
            // is on screen matches the code printed on the visitor's phone.
            onChangeText={(t) => {
              setCode(t.toUpperCase());
              if (error) setError(null);
            }}
            placeholder="A1B2C3"
            placeholderTextColor={COLORS.textDisabled}
            autoCapitalize="characters"
            autoCorrect={false}
            autoComplete="off"
            spellCheck={false}
            returnKeyType="search"
            onSubmitEditing={handleVerify}
            editable={!verifying}
            accessibilityLabel="Visitor pass code"
            style={s.codeInput}
          />
          <Button
            title="Verify"
            icon="search-outline"
            onPress={handleVerify}
            loading={verifying}
            disabled={!code.trim()}
            fullWidth
            style={s.verifyButton}
          />
        </Card>

        {error ? <ErrorNotice message={error} /> : null}

        {pass ? (
          <PassResult
            pass={pass}
            usable={usable}
            admitted={admitted}
            admitting={admitting}
            onAdmit={handleAdmit}
            onClear={reset}
          />
        ) : null}

        {/* The shift at a glance. Below the fold on purpose — it is context, not
            the task. */}
        <View style={s.counters}>
          <Counter
            icon="checkmark-circle-outline"
            tint={COLORS.successTint}
            accent={COLORS.success}
            value={summary.data?.validNow ?? 0}
            label="Valid now"
          />
          <Counter
            icon="time-outline"
            tint={COLORS.warningTint}
            accent={COLORS.warning}
            value={summary.data?.expectedLater ?? 0}
            label="Expected later"
          />
          <Counter
            icon="enter-outline"
            tint={COLORS.infoTint}
            accent={COLORS.info}
            value={summary.data?.enteredRecently ?? 0}
            label={`Entered (${summary.data?.recentHours ?? 12}h)`}
          />
        </View>
      </ScreenScroll>
    </SafeAreaView>
  );
}

// ─── Result card ──────────────────────────────────────────────────────────────

function PassResult({
  pass,
  usable,
  admitted,
  admitting,
  onAdmit,
  onClear,
}: {
  pass: GuardPass;
  usable: boolean;
  admitted: boolean;
  admitting: boolean;
  onAdmit: () => void;
  onClear: () => void;
}) {
  const unit = [pass.tower_name, pass.unit_number].filter(Boolean).join(' — ') || '—';

  return (
    <Card padded={false} style={usable ? s.resultOk : undefined}>
      <View style={[s.resultHead, usable && s.resultHeadOk]}>
        <View style={s.flex}>
          <Text style={[TYPE.overline, usable && { color: 'rgba(255,255,255,0.75)' }]}>Visitor</Text>
          <Text style={[TYPE.pageTitle, s.resultName, usable && { color: COLORS.textOnAccent }]} numberOfLines={2}>
            {pass.visitor_name}
          </Text>
        </View>
        <StatusPill status={pass.status} map={PASS_STATUS} />
      </View>

      <View style={s.codeStrip}>
        <Text style={TYPE.overline}>Pass code</Text>
        <Text style={s.codeStripValue}>{pass.pass_code}</Text>
      </View>

      <View style={s.resultDetails}>
        <InfoRow label="Unit" value={unit} />
        <InfoRow label="Resident" value={pass.resident_name} />
        <InfoRow label="Purpose" value={pass.purpose} />
        <InfoRow label="Vehicle" value={pass.vehicle} />
        <InfoRow label="Valid from" value={formatDateTime(pass.valid_from)} />
        <InfoRow label="Valid until" value={formatDateTime(pass.valid_until)} />
        {pass.visitor_phone ? (
          <InfoRow
            label="Visitor phone"
            value={
              <Pressable
                onPress={() => void callNumber(pass.visitor_phone)}
                accessibilityRole="button"
                accessibilityLabel={`Call ${pass.visitor_phone}`}
                style={({ pressed }) => [s.phoneLink, pressed && { opacity: 0.6 }]}
              >
                <Ionicons name="call-outline" size={15} color={COLORS.primary} />
                <Text style={[TYPE.body, { color: COLORS.primary }]}>{pass.visitor_phone}</Text>
              </Pressable>
            }
          />
        ) : null}
      </View>

      <View style={s.resultActions}>
        {admitted ? (
          <View style={[s.verdict, { backgroundColor: COLORS.successTint }]}>
            <Ionicons name="checkmark-circle" size={19} color={COLORS.success} />
            <Text style={[TYPE.button, { color: COLORS.success }]}>Entry recorded</Text>
          </View>
        ) : usable ? (
          <Button
            title="Allow entry"
            icon="enter-outline"
            onPress={onAdmit}
            loading={admitting}
            style={s.flex}
          />
        ) : (
          <View style={[s.verdict, { backgroundColor: COLORS.cardMuted }]}>
            <Ionicons name="close-circle" size={19} color={COLORS.textSecondary} />
            <Text style={[TYPE.body, s.flex, { color: COLORS.textSecondary }]}>
              {passUnusableReason(pass)}
            </Text>
          </View>
        )}
        <Button title="Clear" variant="secondary" onPress={onClear} />
      </View>
    </Card>
  );
}

// ─── Shift counters ───────────────────────────────────────────────────────────

function Counter({
  icon,
  tint,
  accent,
  value,
  label,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  tint: string;
  accent: string;
  value: number;
  label: string;
}) {
  return (
    <View style={s.counter}>
      <View style={[s.counterIcon, { backgroundColor: tint }]}>
        <Ionicons name={icon} size={16} color={accent} />
      </View>
      <Text style={TYPE.statValue}>{value}</Text>
      <Text style={TYPE.caption} numberOfLines={2}>
        {label}
      </Text>
    </View>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.screen },
  flex: { flex: 1 },

  header: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  headerText: { flex: 1, gap: 2 },
  badge: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },

  codeInput: {
    marginTop: SPACING.sm,
    minHeight: 58,
    paddingHorizontal: SPACING.lg,
    borderWidth: 2,
    borderColor: COLORS.borderStrong,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.cardMuted,
    textAlign: 'center',
    ...TYPE.code,
  },
  verifyButton: { marginTop: SPACING.md },

  resultOk: { borderColor: COLORS.primary },
  resultHead: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.md,
    padding: SPACING.lg,
  },
  resultHeadOk: { backgroundColor: COLORS.primary },
  resultName: { fontSize: 22, lineHeight: 28, marginTop: 2 },

  codeStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
    backgroundColor: COLORS.cardMuted,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.divider,
  },
  codeStripValue: {
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 2,
    color: COLORS.primaryDark,
  },

  resultDetails: { paddingHorizontal: SPACING.lg, paddingVertical: SPACING.sm },
  phoneLink: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs },

  resultActions: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, padding: SPACING.lg, paddingTop: SPACING.md },
  verdict: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    minHeight: 44,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.md,
  },

  counters: { flexDirection: 'row', gap: SPACING.md },
  counter: {
    flex: 1,
    gap: SPACING.xs,
    padding: SPACING.md,
    backgroundColor: COLORS.card,
    borderRadius: RADIUS.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.border,
  },
  counterIcon: {
    width: 30,
    height: 30,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.xs,
  },
});
