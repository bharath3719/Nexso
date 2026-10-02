/**
 * Gate account.
 *
 * Thin by design. A guard account is one shared login per society, not a person,
 * so there is no profile to show and nothing to edit — the useful facts are
 * which society this device is signed in to and how to hand over at shift end.
 *
 * Sign out is the real feature here: this is a shared handset, and the token is
 * the only thing separating one shift from the next.
 */

import React from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { ScreenScroll } from '../../src/components/Screen';
import { Avatar, Button, Card, CardHeader, InfoRow } from '../../src/components/ui';
import { useAuth, useSession } from '../../src/lib/auth';
import { API_BASE } from '../../src/lib/api';
import { COLORS, SPACING } from '../../src/theme/tokens';
import { TYPE } from '../../src/theme/type';

export default function GuardAccount() {
  const session = useSession();
  const { signOut } = useAuth();

  function confirmSignOut() {
    Alert.alert(
      'End this shift?',
      'The gate will be signed out on this device. The next guard will need the gate username and password.',
      [
        { text: 'Stay signed in', style: 'cancel' },
        { text: 'Sign out', style: 'destructive', onPress: () => void signOut() },
      ],
    );
  }

  return (
    <ScreenScroll>
      <Card>
        <View style={s.identity}>
          <Avatar name={session.societyName ?? 'Gate'} size={52} />
          <View style={s.identityText}>
            <Text style={TYPE.sectionHeader} numberOfLines={2}>
              {session.societyName ?? 'Your society'}
            </Text>
            <Text style={TYPE.rowMeta} numberOfLines={1}>
              Gate account · {session.username ?? 'signed in'}
            </Text>
          </View>
        </View>
      </Card>

      <Card padded={false}>
        <CardHeader title="What this account can do" />
        <View style={s.details}>
          <InfoRow label="Verify" value="Look up any visitor pass code for this society" />
          <InfoRow label="Admit" value="Mark a valid pass as used, once" />
          <InfoRow label="Cannot" value="See dues, residents' contact details, or any other society data" />
        </View>
      </Card>

      <Card>
        <View style={s.noticeRow}>
          <Ionicons name="time-outline" size={18} color={COLORS.textMuted} />
          <Text style={[TYPE.caption, s.flex]}>
            A gate session lasts about 12 hours. If it ends mid-shift, sign in again with the same
            gate username and password — nothing is lost.
          </Text>
        </View>
      </Card>

      <Button title="Sign out" variant="danger" icon="log-out-outline" onPress={confirmSignOut} fullWidth />

      <Text style={[TYPE.caption, s.footer]}>Nexso · {API_BASE.replace(/^https?:\/\//, '')}</Text>
    </ScreenScroll>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  identity: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  identityText: { flex: 1, gap: 2 },
  details: { paddingHorizontal: SPACING.lg, paddingVertical: SPACING.sm },
  noticeRow: { flexDirection: 'row', alignItems: 'flex-start', gap: SPACING.sm },
  footer: { textAlign: 'center' },
});
