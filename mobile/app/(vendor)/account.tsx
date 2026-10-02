/**
 * Vendor account — the business record as Nexso holds it, and the way out.
 *
 * Read-only on purpose: /api/vendor-portal has no PATCH for the profile, because
 * the fields on it (categories, GST, verification status) are what the admin
 * portal approves a vendor on. A vendor editing them after approval would put
 * the record and the approval out of step, so changes go through Nexso support.
 */

import React from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Screen } from '../../src/components/Screen';
import { Avatar, Button, Card, CardHeader, InfoRow, SectionTitle, StatusPill } from '../../src/components/ui';
import { useApi } from '../../src/hooks/useApi';
import { api, API_BASE } from '../../src/lib/api';
import { useAuth } from '../../src/lib/auth';
import { COLORS, RADIUS, SPACING, VENDOR_STATUS } from '../../src/theme/tokens';
import { TYPE } from '../../src/theme/type';
import { formatDateShort } from '../../src/utils/format';

type Vendor = {
  id: number;
  name: string;
  business_name: string | null;
  owner_name: string | null;
  phone: string | null;
  email: string | null;
  whatsapp_number: string | null;
  categories: string[] | null;
  active: boolean;
  verification_status: string;
  team_size: number | null;
  emergency_availability: boolean | null;
  gst: string | null;
  created_at: string;
};

export default function VendorAccount() {
  const { signOut } = useAuth();

  const state = useApi<{ vendor: Vendor; username: string }>(
    (signal) => api.vendorPortal.profile(signal),
    [],
  );

  function confirmSignOut() {
    Alert.alert('Sign out?', 'You will need to sign in again to see your jobs.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: () => void signOut() },
    ]);
  }

  return (
    <Screen state={state}>
      {({ vendor, username }) => {
        const displayName = vendor.business_name || vendor.name;
        const categories = vendor.categories ?? [];

        return (
          <>
            <Card>
              <View style={s.identity}>
                <Avatar name={displayName} size={52} />
                <View style={s.identityText}>
                  <Text style={TYPE.sectionHeader} numberOfLines={2}>
                    {displayName}
                  </Text>
                  <Text style={TYPE.rowMeta} numberOfLines={1}>
                    {username}
                  </Text>
                </View>
              </View>

              <View style={s.pills}>
                <StatusPill status={vendor.verification_status} map={VENDOR_STATUS} />
                {!vendor.active ? <StatusPill status="INACTIVE" map={VENDOR_STATUS} /> : null}
                {vendor.emergency_availability ? (
                  <View style={s.emergency}>
                    <Ionicons name="alarm-outline" size={13} color={COLORS.warning} />
                    <Text style={[TYPE.caption, { color: COLORS.warning }]}>24×7 emergency</Text>
                  </View>
                ) : null}
              </View>
            </Card>

            {categories.length ? (
              <View>
                <SectionTitle>Services you are listed for</SectionTitle>
                <View style={s.tags}>
                  {categories.map((category) => (
                    <View key={category} style={s.tag}>
                      <Text style={[TYPE.caption, { color: COLORS.textBody }]}>{category}</Text>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}

            <Card padded={false}>
              <CardHeader title="Business details" />
              <View style={s.details}>
                <InfoRow label="Trading name" value={vendor.name} />
                <InfoRow label="Owner" value={vendor.owner_name} />
                <InfoRow label="Phone" value={vendor.phone} />
                <InfoRow label="WhatsApp" value={vendor.whatsapp_number} />
                <InfoRow label="Email" value={vendor.email} />
                <InfoRow label="Team size" value={vendor.team_size != null ? String(vendor.team_size) : null} />
                <InfoRow label="GST" value={vendor.gst} />
                <InfoRow label="On Nexso since" value={formatDateShort(vendor.created_at)} />
              </View>
            </Card>

            <Card>
              <View style={s.noticeRow}>
                <Ionicons name="information-circle-outline" size={18} color={COLORS.textMuted} />
                <Text style={[TYPE.caption, s.flex]}>
                  These details are what societies see when assigning work. To change any of them,
                  contact Nexso support — they are part of your verification.
                </Text>
              </View>
            </Card>

            <Button title="Sign out" variant="danger" icon="log-out-outline" onPress={confirmSignOut} fullWidth />

            <Text style={[TYPE.caption, s.footer]}>Nexso · {API_BASE.replace(/^https?:\/\//, '')}</Text>
          </>
        );
      }}
    </Screen>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },

  identity: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  identityText: { flex: 1, gap: 2 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: SPACING.sm, marginTop: SPACING.md },
  emergency: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs },

  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  tag: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.border,
  },

  details: { paddingHorizontal: SPACING.lg, paddingVertical: SPACING.sm },
  noticeRow: { flexDirection: 'row', alignItems: 'flex-start', gap: SPACING.sm },

  footer: { textAlign: 'center' },
});
