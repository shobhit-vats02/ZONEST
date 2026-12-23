import { Image as ExpoImage } from 'expo-image';
import { router } from 'expo-router';
import { Eye, Flag, ServerOff, ShieldAlert } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState, SegmentedControl, Skeleton } from '@/components/ui/Controls';
import { Screen, ScreenHeader } from '@/components/ui/Screen';
import { TextField } from '@/components/ui/TextField';
import { ZText } from '@/components/ui/ZText';
import { isSupabaseConfigured } from '@/constants/config';
import { useAuthStore } from '@/features/auth/authStore';
import { REPORT_CATEGORIES } from '@/features/properties/propertyConstants';
import { useProfileQuery } from '@/features/profile/useProfileQueries';
import {
  REPORT_STATUS_LABELS,
  userReportCategoryLabel,
  verificationDocKindLabel,
} from '@/features/trust/trustConstants';
import type { ReportStatus } from '@/features/trust/trustTypes';
import { getVerificationImageUrl, type PendingVerification } from '@/services/adminService';
import { radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeContext';

import {
  isTerminalReportStatus,
  mergeReportQueue,
  nextReportStatuses,
  queueCounts,
  type QueueItem,
} from './reportQueue';
import { useAdminActions, useAdminReports, usePendingVerifications } from './useAdminQueries';

type AdminTab = 'reports' | 'verifications';

function formatDate(iso: string): string {
  const parsed = new Date(iso);
  return Number.isNaN(parsed.getTime())
    ? ''
    : parsed.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function listingCategoryLabel(category: string): string {
  return REPORT_CATEGORIES.find((option) => option.key === category)?.label ?? category;
}

function StatusChip({ status }: { status: ReportStatus }) {
  const { colors } = useTheme();
  const color =
    status === 'resolved'
      ? colors.success
      : status === 'action_required'
        ? colors.error
        : status === 'under_review'
          ? colors.primary
          : status === 'dismissed'
            ? colors.textMuted
            : colors.warning;
  return (
    <View
      style={{
        backgroundColor: colors.surfaceElevated,
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: 999,
        paddingHorizontal: spacing.sm,
        paddingVertical: spacing.xs,
        alignSelf: 'flex-start',
      }}
    >
      <ZText variant="caption" color={color}>
        {REPORT_STATUS_LABELS[status]}
      </ZText>
    </View>
  );
}

interface AdminActions {
  busyId: string | null;
  isBusy: (targetId: string) => boolean;
  setListingReportStatus: (reportId: string, status: ReportStatus) => void;
  setUserReportStatus: (reportId: string, status: ReportStatus) => void;
  hideProperty: (propertyId: string) => void;
  setSuspension: (userId: string, suspended: boolean) => void;
  reviewVerification: (submissionId: string, outcome: 'approved' | 'rejected', note: string | null) => void;
}

function ReportCard({
  item,
  propertyTitles,
  userNames,
  actions,
}: {
  item: QueueItem;
  propertyTitles: Record<string, string>;
  userNames: Record<string, string>;
  actions: AdminActions;
}) {
  const { colors } = useTheme();
  const report = item.report;
  const busy = actions.isBusy(report.id);
  const transitions = nextReportStatuses(report.status);
  const terminal = isTerminalReportStatus(report.status);

  const title =
    item.kind === 'listing'
      ? (propertyTitles[item.report.propertyId] ?? 'A property')
      : (userNames[item.report.reportedUserId] ?? 'A member');
  const category =
    item.kind === 'listing'
      ? listingCategoryLabel(item.report.category)
      : userReportCategoryLabel(item.report.category);
  const details = item.kind === 'listing' ? item.report.description : item.report.details;
  const reporterName = userNames[report.reporterId] ?? null;

  return (
    <Card>
      <View style={{ gap: spacing.sm }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          <Flag size={14} color={colors.warning} />
          <ZText variant="label" color={colors.primary}>
            {item.kind === 'listing' ? 'LISTING' : 'MEMBER'}
          </ZText>
          <StatusChip status={report.status} />
        </View>
        <ZText variant="bodyMedium" numberOfLines={1}>
          {title}
        </ZText>
        <ZText variant="caption" muted>
          {category} · reported by {reporterName ?? 'a member'} · {formatDate(report.createdAt)}
        </ZText>
        {details ? <ZText variant="caption">“{details}”</ZText> : null}

        {!terminal ? (
          <View style={{ gap: spacing.sm }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
              {transitions.map((next) => (
                <Button
                  key={next}
                  title={REPORT_STATUS_LABELS[next]}
                  variant={next === 'resolved' ? 'primary' : 'secondary'}
                  onPress={() =>
                    item.kind === 'listing'
                      ? actions.setListingReportStatus(report.id, next)
                      : actions.setUserReportStatus(report.id, next)
                  }
                  loading={busy}
                  disabled={busy}
                  accessibilityLabel={`Set report to ${REPORT_STATUS_LABELS[next]}`}
                />
              ))}
            </View>
            {item.kind === 'listing' ? (
              <Button
                title="Hide this property"
                variant="ghost"
                onPress={() => actions.hideProperty(item.report.propertyId)}
                loading={actions.isBusy(`hide:${item.report.propertyId}`)}
                disabled={actions.isBusy(`hide:${item.report.propertyId}`)}
                accessibilityLabel="Hide the reported property"
              />
            ) : (
              <View style={{ gap: spacing.xs }}>
                <Button
                  title="Suspend this member"
                  variant="ghost"
                  onPress={() => actions.setSuspension(item.report.reportedUserId, true)}
                  loading={actions.isBusy(item.report.reportedUserId)}
                  disabled={actions.isBusy(item.report.reportedUserId)}
                  accessibilityLabel="Suspend the reported member"
                />
                <ZText variant="caption" muted>
                  Suspended members are signed out everywhere and hidden from discovery.
                </ZText>
              </View>
            )}
          </View>
        ) : (
          <ZText variant="caption" faint>
            Closed — no further actions.
          </ZText>
        )}
      </View>
    </Card>
  );
}

function VerificationCard({
  submission,
  actions,
}: {
  submission: PendingVerification;
  actions: AdminActions;
}) {
  const { colors } = useTheme();
  const [note, setNote] = useState('');
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [imageState, setImageState] = useState<'idle' | 'loading' | 'failed'>('idle');
  const busy = actions.isBusy(submission.id);

  const loadImage = async () => {
    setImageState('loading');
    const url = await getVerificationImageUrl(submission.storagePath);
    if (url) {
      setImageUrl(url);
      setImageState('idle');
    } else {
      setImageState('failed');
    }
  };

  return (
    <Card>
      <View style={{ gap: spacing.sm }}>
        <ZText variant="bodyMedium" numberOfLines={1}>
          {submission.displayName ?? 'A member'}
        </ZText>
        <ZText variant="caption" muted>
          {verificationDocKindLabel(submission.docKind)} · submitted {formatDate(submission.createdAt)}
        </ZText>

        {imageUrl ? (
          <ExpoImage
            source={{ uri: imageUrl }}
            style={{ width: '100%', height: 200, borderRadius: radius.md }}
            contentFit="contain"
            accessibilityLabel="ID document submitted by the member"
          />
        ) : (
          <Button
            title={imageState === 'loading' ? 'Loading document…' : imageState === 'failed' ? 'Couldn’t load — tap to retry' : 'View document'}
            variant="secondary"
            leadingIcon={<Eye size={16} color={colors.primary} />}
            onPress={() => void loadImage()}
            loading={imageState === 'loading'}
            disabled={imageState === 'loading'}
            accessibilityLabel="View the submitted ID document"
          />
        )}

        <TextField
          label="Review note (optional)"
          value={note}
          onChangeText={setNote}
          placeholder="Shown to the member if rejected"
          maxLength={500}
          accessibilityLabel="Verification review note"
        />

        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          <Button
            title="Approve"
            onPress={() =>
              actions.reviewVerification(submission.id, 'approved', note.trim() || null)
            }
            loading={busy}
            disabled={busy}
            style={{ flex: 1 }}
            accessibilityLabel="Approve this ID verification"
          />
          <Button
            title="Reject"
            variant="danger"
            onPress={() =>
              actions.reviewVerification(submission.id, 'rejected', note.trim() || null)
            }
            loading={busy}
            disabled={busy}
            style={{ flex: 1 }}
            accessibilityLabel="Reject this ID verification"
          />
        </View>
      </View>
    </Card>
  );
}

/**
 * Admin console (Phase 5): moderation queue for listing + member
 * reports, and the ID-verification review queue. The UI gate here is
 * cosmetic — RLS (`is_admin`) is the real enforcement.
 */
export function AdminScreen() {
  const { colors } = useTheme();
  const user = useAuthStore((state) => state.user);
  const userId = user?.id ?? null;
  const profileQuery = useProfileQuery(userId);
  const isAdmin = profileQuery.data?.is_admin === true;
  const reportsQuery = useAdminReports(isAdmin);
  const verificationsQuery = usePendingVerifications(isAdmin);
  const actions = useAdminActions(userId);
  const [tab, setTab] = useState<AdminTab>('reports');
  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

  if (!isSupabaseConfigured) {
    return (
      <Screen>
        <ScreenHeader title="Admin console" onBack={back} />
        <EmptyState
          icon={<ServerOff size={28} color={colors.primary} />}
          title="Backend not configured"
          message="The admin console needs the ZONEST backend (see docs/SETUP_SUPABASE.md)."
        />
      </Screen>
    );
  }

  if (!userId) {
    return (
      <Screen>
        <ScreenHeader title="Admin console" onBack={back} />
        <EmptyState
          icon={<ShieldAlert size={28} color={colors.primary} />}
          title="Admins only"
          message="Sign in with an admin account to review reports and verifications."
          action={<Button title="Go to sign in" onPress={() => router.replace('/(auth)/login')} />}
        />
      </Screen>
    );
  }

  if (profileQuery.isPending) {
    return (
      <Screen>
        <ScreenHeader title="Admin console" onBack={back} />
        <Skeleton height={140} />
      </Screen>
    );
  }

  if (!isAdmin) {
    return (
      <Screen>
        <ScreenHeader title="Admin console" onBack={back} />
        <EmptyState
          icon={<ShieldAlert size={28} color={colors.warning} />}
          title="Admins only"
          message="This area is restricted. The server enforces it too — non-admin accounts cannot read the queues even if they reach this screen."
        />
      </Screen>
    );
  }

  const reportData = reportsQuery.data ?? { listings: [], users: [], propertyTitles: {}, userNames: {} };
  const queueItems = mergeReportQueue(reportData.listings, reportData.users);
  const counts = queueCounts(queueItems);
  const verifications = verificationsQuery.data ?? [];

  return (
    <Screen>
      <ScreenHeader title="Admin console" subtitle="Reports and ID verifications" onBack={back} />
      <View style={{ gap: spacing.md, paddingBottom: spacing.xl }}>
        <SegmentedControl<AdminTab>
          accessibilityLabel="Admin section"
          options={[
            { label: `Reports (${counts.open})`, value: 'reports' },
            { label: `Verifications (${verifications.length})`, value: 'verifications' },
          ]}
          value={tab}
          onChange={setTab}
        />

        {actions.error ? (
          <Card>
            <View style={{ gap: spacing.sm }}>
              <ZText variant="bodyMedium" color={colors.error}>
                {actions.error}
              </ZText>
              <Button title="Dismiss" variant="ghost" onPress={actions.clearError} />
            </View>
          </Card>
        ) : null}

        {tab === 'reports' ? (
          reportsQuery.isPending ? (
            <>
              <Skeleton height={150} />
              <Skeleton height={150} />
            </>
          ) : reportsQuery.isError ? (
            <EmptyState
              icon={<ServerOff size={28} color={colors.error} />}
              title="Couldn’t load the queue"
              message="Check your connection and try again."
              action={<Button title="Retry" onPress={() => void reportsQuery.refetch()} />}
            />
          ) : queueItems.length === 0 ? (
            <EmptyState
              icon={<Flag size={28} color={colors.success} />}
              title="Queue is clear"
              message="No reports yet. Listing and member reports will appear here newest-first."
            />
          ) : (
            <>
              <ZText variant="caption" muted>
                {counts.open} open ({counts.listingOpen} listings · {counts.userOpen} members) ·{' '}
                {counts.total} total
              </ZText>
              {queueItems.map((item) => (
                <ReportCard
                  key={`${item.kind}:${item.report.id}`}
                  item={item}
                  propertyTitles={reportData.propertyTitles}
                  userNames={reportData.userNames}
                  actions={actions}
                />
              ))}
            </>
          )
        ) : verificationsQuery.isPending ? (
          <Skeleton height={220} />
        ) : verificationsQuery.isError ? (
          <EmptyState
            icon={<ServerOff size={28} color={colors.error} />}
            title="Couldn’t load verifications"
            message="Check your connection and try again."
            action={<Button title="Retry" onPress={() => void verificationsQuery.refetch()} />}
          />
        ) : verifications.length === 0 ? (
          <EmptyState
            icon={<ShieldAlert size={28} color={colors.success} />}
            title="No pending verifications"
            message="New ID submissions will appear here for review."
          />
        ) : (
          verifications.map((submission) => (
            <VerificationCard key={submission.id} submission={submission} actions={actions} />
          ))
        )}
      </View>
    </Screen>
  );
}
