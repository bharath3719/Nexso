/**
 * Vendor overview.
 *
 * Leads with new work, because that is the only thing on this screen that has a
 * deadline attached — a ticket sitting in ASSIGNED is one the vendor has not
 * acknowledged, and routes/ticketEscalationScheduler.js escalates it on the
 * society's behalf if it stays there.
 *
 * The counts come from /stats rather than being derived from the ticket list, so
 * they stay right even though the list is paged.
 */

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { ScreenScroll } from '../../src/components/Screen';
import {
  Avatar,
  Button,
  Card,
  Chevron,
  ErrorNotice,
  Loading,
  Row,
  SectionTitle,
  StatTile,
  StatusPill,
} from '../../src/components/ui';
import { useApi } from '../../src/hooks/useApi';
import { api } from '../../src/lib/api';
import { useSession } from '../../src/lib/auth';
import { CATEGORY_ICON } from '../../src/constants';
import { COLORS, PRIORITY, RADIUS, SPACING, VENDOR_STATUS } from '../../src/theme/tokens';
import { TYPE } from '../../src/theme/type';
import { formatRelative } from '../../src/utils/format';
import { jobLocation, type VendorJob } from '../../src/utils/jobs';

type Stats = { assigned: number; inProgress: number; resolved: number; closed: number; total: number };
type Profile = { name: string; business_name: string | null; verification_status: string; active: boolean };

/** Newest unacknowledged jobs shown inline before the "see all" row takes over. */
const PREVIEW_COUNT = 3;

export default function VendorHome() {
  const session = useSession();
  const router = useRouter();

  const state = useApi(async (signal) => {
    // Each call is caught separately: a vendor whose profile row was deleted
    // should still see their job list rather than a blank error screen.
    const [stats, profile, jobs] = await Promise.all([
      api.vendorPortal.stats(signal).catch(() => null),
      api.vendorPortal.profile(signal).catch(() => null),
      api.vendorPortal.tickets({ status: 'ASSIGNED', limit: '5' }, signal).catch(() => null),
    ]);
    return {
      stats: stats as Stats | null,
      vendor: (profile?.vendor ?? null) as Profile | null,
      newJobs: ((jobs?.tickets ?? []) as VendorJob[]).slice(0, PREVIEW_COUNT),
    };
  }, []);

  const { data, loading, refreshing, error, refresh, reload } = state;

  if (loading && !data) {
    return (
      <SafeAreaView style={s.safe} edges={['top']}>
        <Loading />
      </SafeAreaView>
    );
  }

  const stats = data?.stats;
  const vendor = data?.vendor;
  const newJobs = data?.newJobs ?? [];

  const displayName = vendor?.business_name || vendor?.name || session.username || 'Your business';
  const newCount = stats?.assigned ?? 0;
  const openCount = newCount + (stats?.inProgress ?? 0);

  // `active = false` is the society switching a vendor off; verification_status
  // is the approval workflow. They are separate columns and either one stops new
  // work arriving, so both surface here rather than only the status pill.
  const suspended = vendor ? !vendor.active || vendor.verification_status !== 'APPROVED' : false;

  return (
    <SafeAreaView style={s.safe} edges={['top']}>
      <ScreenScroll refreshing={refreshing} onRefresh={refresh}>
        {error ? <ErrorNotice message={error} onRetry={reload} /> : null}

        <View style={s.greeting}>
          <View style={s.greetingText}>
            <Text style={TYPE.pageTitle} numberOfLines={1}>
              {displayName}
            </Text>
            <Text style={TYPE.pageSubtitle} numberOfLines={1}>
              {openCount === 0 ? 'No open jobs right now' : `${openCount} job${openCount === 1 ? '' : 's'} open`}
            </Text>
          </View>
          <Avatar name={displayName} size={46} />
        </View>

        {suspended && vendor ? (
          <Card>
            <View style={s.noticeRow}>
              <Ionicons name="warning-outline" size={20} color={COLORS.warning} />
              <View style={s.flex}>
                <Text style={TYPE.rowTitle}>Not taking new work</Text>
                <Text style={TYPE.rowMeta}>
                  {vendor.active
                    ? 'Your account is awaiting verification by Nexso. Existing jobs are unaffected.'
                    : 'Your account has been deactivated. Contact Nexso support.'}
                </Text>
              </View>
              <StatusPill
                status={vendor.active ? vendor.verification_status : 'INACTIVE'}
                map={VENDOR_STATUS}
              />
            </View>
          </Card>
        ) : null}

        {/* New work first — this is what the app is opened for. */}
        {newCount > 0 ? (
          <View>
            <SectionTitle>New jobs</SectionTitle>
            <Card padded={false}>
              {newJobs.map((job, i) => (
                <Row
                  key={job.id}
                  last={i === newJobs.length - 1 && newCount <= newJobs.length}
                  onPress={() => router.push('/(vendor)/jobs?status=ASSIGNED')}
                >
                  <View style={[s.icon, job.priority === 'URGENT' && { backgroundColor: COLORS.dangerTint }]}>
                    <Ionicons
                      name={(CATEGORY_ICON[job.category] ?? 'help-circle-outline') as never}
                      size={18}
                      color={job.priority === 'URGENT' ? COLORS.danger : COLORS.textSecondary}
                    />
                  </View>
                  <View style={s.flex}>
                    <Text style={TYPE.rowTitle} numberOfLines={1}>
                      {job.category}
                    </Text>
                    <Text style={TYPE.rowMeta} numberOfLines={1}>
                      {jobLocation(job)} · {formatRelative(job.created_at)}
                    </Text>
                  </View>
                  {job.priority === 'URGENT' ? <StatusPill status="URGENT" map={PRIORITY} /> : <Chevron />}
                </Row>
              ))}

              {newCount > newJobs.length ? (
                <Row last onPress={() => router.push('/(vendor)/jobs?status=ASSIGNED')}>
                  <Text style={[TYPE.rowTitle, s.flex, { color: COLORS.primary }]}>
                    See all {newCount} new jobs
                  </Text>
                  <Chevron />
                </Row>
              ) : null}
            </Card>
          </View>
        ) : (
          <Card>
            <View style={s.noticeRow}>
              <Ionicons name="checkmark-circle" size={22} color={COLORS.success} />
              <Text style={[TYPE.body, s.flex]}>
                Nothing new. You will see a job here as soon as a society assigns one to you.
              </Text>
            </View>
          </Card>
        )}

        {/* Workload */}
        <View>
          <SectionTitle>Your work</SectionTitle>
          <View style={s.tiles}>
            <StatTile
              label="New"
              value={newCount}
              icon="sparkles-outline"
              tint={COLORS.warningTint}
              accent={COLORS.warning}
              onPress={() => router.push('/(vendor)/jobs?status=ASSIGNED')}
            />
            <StatTile
              label="In progress"
              value={stats?.inProgress ?? 0}
              icon="hourglass-outline"
              tint={COLORS.infoTint}
              accent={COLORS.info}
              onPress={() => router.push('/(vendor)/jobs?status=IN_PROGRESS')}
            />
            <StatTile
              label="Resolved"
              value={stats?.resolved ?? 0}
              icon="checkmark-done-outline"
              tint={COLORS.successTint}
              accent={COLORS.success}
              onPress={() => router.push('/(vendor)/jobs?status=RESOLVED')}
            />
          </View>
        </View>

        <Card>
          <View style={s.lifetime}>
            <View style={s.flex}>
              <Text style={TYPE.sectionHeader}>{stats?.total ?? 0} jobs all time</Text>
              <Text style={TYPE.rowMeta}>
                {stats?.closed ?? 0} closed by the society after you resolved them
              </Text>
            </View>
          </View>
          <Button
            title="Open job list"
            variant="secondary"
            onPress={() => router.push('/(vendor)/jobs')}
            fullWidth
            style={s.lifetimeAction}
          />
        </Card>
      </ScreenScroll>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.screen },
  flex: { flex: 1 },

  greeting: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  greetingText: { flex: 1, gap: 2 },

  icon: { width: 38, height: 38, borderRadius: RADIUS.md, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.cardMuted },
  noticeRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },

  tiles: { flexDirection: 'row', gap: SPACING.md },

  lifetime: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  lifetimeAction: { marginTop: SPACING.lg },
});
