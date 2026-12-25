import { useRouter } from 'expo-router';
import { Image as ExpoImage } from 'expo-image';
import { Lock, MapPin, MoreHorizontal, ServerOff, ShieldAlert } from 'lucide-react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { Alert, ScrollView, View } from 'react-native';

import { ScoreBreakdown } from '@/components/roommate/ScoreBreakdown';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/shared/IconButton';
import { VerifiedBadge } from '@/components/trust/VerifiedBadge';
import { UserReportSheet } from '@/components/trust/UserReportSheet';
import { Card } from '@/components/ui/Card';
import { EmptyState, Skeleton } from '@/components/ui/Controls';
import { Screen, ScreenHeader } from '@/components/ui/Screen';
import { ZText } from '@/components/ui/ZText';
import { BACKEND_NOT_CONFIGURED_MESSAGE, isSupabaseConfigured } from '@/constants/config';
import { DEMO_MODE_ENABLED, DEMO_VIEWER_INPUTS, isDemoRoommateId } from '@/demo/demoData';
import { useAuthStore } from '@/features/auth/authStore';
import { formatINR } from '@/features/properties/costBreakdown';
import { moveInPeriodLabel, accommodationTypeLabel } from '@/constants/onboarding';
import { evaluateCompatibility } from './compatibility';
import { lookupConnection, scoreLabel } from './connectionState';
import {
  CLEANLINESS_LABELS,
  COOKING_FREQUENCIES,
  DRINKING_OPTIONS,
  FOOD_HABITS,
  GUEST_FREQUENCIES,
  NOISE_LABELS,
  OCCUPATION_OPTIONS,
  SHARING_OPTIONS,
  SLEEP_SCHEDULES,
  SMOKING_OPTIONS,
  SOCIAL_STYLES,
  STUDY_WORK_STYLES,
  WAKE_BUCKETS,
  optionLabel,
} from './roommateConstants';
import { useCandidate, useConnections, useMyCompatibilityInputs } from './useRoommateQueries';
import { blockUser, readableTrustError } from '@/services/trustService';
import { useConnectionActions } from './useConnectionActions';
import { radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeContext';

function TraitRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md }}>
      <ZText variant="caption" muted style={{ flex: 1 }}>
        {label}
      </ZText>
      <ZText variant="bodyMedium">{value}</ZText>
    </View>
  );
}

export function CandidateProfile({ userId: candidateId }: { userId: string }) {
  const { colors } = useTheme();
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const myUserId = user?.id ?? null;

  const candidateQuery = useCandidate(candidateId);
  const connectionsQuery = useConnections(myUserId);
  const myInputs = useMyCompatibilityInputs(myUserId);
  const actions = useConnectionActions(myUserId);

  const queryClient = useQueryClient();
  const [reportOpen, setReportOpen] = useState(false);
  const [blockError, setBlockError] = useState<string | null>(null);
  const blockMutation = useMutation({
    mutationFn: () => blockUser(myUserId as string, candidateId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['roommate-connections', myUserId] });
      void queryClient.invalidateQueries({ queryKey: ['my-blocks', myUserId] });
      void queryClient.invalidateQueries({ queryKey: ['my-blocked-ids', myUserId] });
      router.replace('/roommates');
    },
    onError: (err) =>
      setBlockError(readableTrustError(err, 'Couldn’t block that person. Please try again.')),
  });

  const candidate = candidateQuery.data ?? null;
  const connections = connectionsQuery.data ?? [];
  const lookup = lookupConnection(candidateId, myUserId, connections);
  const connectionId = lookup.connection?.id ?? null;
  const connected = lookup.state === 'connected';

  const result = useMemo(() => {
    const inputs = myInputs ?? (!myUserId && candidate?.isDemo ? DEMO_VIEWER_INPUTS : null);
    if (!candidate || !inputs) return null;
    return evaluateCompatibility(inputs, candidate.inputs);
  }, [candidate, myInputs, myUserId]);

  const back = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/roommates'));

  if (!isSupabaseConfigured && !(DEMO_MODE_ENABLED && isDemoRoommateId(candidateId))) {
    return (
      <Screen>
        <EmptyState
          icon={<ServerOff size={28} color={colors.warning} />}
          title="Backend not connected yet"
          message={BACKEND_NOT_CONFIGURED_MESSAGE}
        />
      </Screen>
    );
  }

  if (candidateQuery.isLoading) {
    return (
      <Screen scrollable={false}>
        <View style={{ padding: spacing.md, gap: spacing.md }}>
          <Skeleton height={180} radius={radius.lg} />
          <Skeleton height={260} radius={radius.lg} />
          <Skeleton height={200} radius={radius.lg} />
        </View>
      </Screen>
    );
  }

  if (!candidate) {
    return (
      <Screen>
        <View style={{ paddingHorizontal: spacing.md }}>
          <ScreenHeader title="Roommate" onBack={back} />
        </View>
        <View style={{ padding: spacing.md }}>
          <EmptyState
            icon={<ShieldAlert size={28} color={colors.error} />}
            title="Profile unavailable"
            message="This person may have turned off discovery visibility, or the profile no longer exists."
            action={<Button title="Back to roommates" variant="secondary" onPress={back} />}
          />
        </View>
      </Screen>
    );
  }

  const lifestyle = candidate.inputs.lifestyle;
  const name = candidate.displayName ?? 'ZONEST member';

  const firstName = name.split(' ')[0] ?? name;
  const openSafetyMenu = () => {
    Alert.alert(name, 'Report or block if someone crosses a line. Blocking is anonymous and immediate.', [
      { text: `Report ${firstName}`, onPress: () => setReportOpen(true) },
      {
        text: `Block ${firstName}`,
        style: 'destructive',
        onPress: () => {
          Alert.alert(
            `Block ${firstName}?`,
            'They’ll disappear from your discovery and connections, and can’t contact you again. They won’t be notified.',
            [
              { text: 'Cancel', style: 'cancel' },
              {
                text: 'Block',
                style: 'destructive',
                onPress: () => {
                  setBlockError(null);
                  blockMutation.mutate();
                },
              },
            ],
          );
        },
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };
  const budget = (() => {
    const min = candidate.inputs.budgetMinMonthly;
    const max = candidate.inputs.budgetMaxMonthly;
    if (min == null && max == null) return 'Not stated';
    if (min != null && max != null) return `${formatINR(min)}–${formatINR(max)} / month`;
    if (max != null) return `Up to ${formatINR(max)} / month`;
    return `From ${formatINR(min)} / month`;
  })();

  return (
    <Screen scrollable={false} edges={['top', 'left', 'right']}>
      <View style={{ paddingHorizontal: spacing.md }}>
        <ScreenHeader
          title={name.split(' ')[0] ?? name}
          subtitle="Roommate profile"
          onBack={back}
          right={
            candidateId !== myUserId && !candidate?.isDemo ? (
              <IconButton
                accessibilityLabel={`Report or block ${name}`}
                onPress={openSafetyMenu}
                icon={<MoreHorizontal size={20} color={colors.text} />}
              />
            ) : undefined
          }
        />
        {blockError ? (
          <ZText variant="caption" color={colors.error} style={{ marginTop: spacing.xs }}>
            {blockError}
          </ZText>
        ) : null}
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.md, paddingBottom: 140, gap: spacing.md }} showsVerticalScrollIndicator={false}>
        {/* Identity */}
        <Card>
          <View style={{ gap: spacing.sm }}>
            <View style={{ flexDirection: 'row', gap: spacing.md, alignItems: 'center' }}>
              {candidate.avatarUrl ? (
                <ExpoImage
                  source={{ uri: candidate.avatarUrl }}
                  style={{ width: 64, height: 64, borderRadius: radius.pill }}
                  contentFit="cover"
                  accessibilityLabel={`Profile photo of ${name}`}
                />
              ) : (
                <View
                  style={{
                    width: 64,
                    height: 64,
                    borderRadius: radius.pill,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: colors.surfaceElevated,
                    borderWidth: 1,
                    borderColor: colors.border,
                  }}
                >
                  <ZText variant="heading" color={colors.primary}>
                    {(name.slice(0, 1) || '?').toUpperCase()}
                  </ZText>
                </View>
              )}
              <View style={{ flex: 1, gap: 2 }}>
                <ZText variant="heading">{name}</ZText>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <MapPin size={14} color={colors.textFaint} />
                  <ZText variant="body" muted>
                    {[candidate.city, candidate.preferredLocality].filter(Boolean).join(', ') || 'City not stated'}
                  </ZText>
                </View>
                <ZText variant="caption" muted>
                  {optionLabel(OCCUPATION_OPTIONS, lifestyle.occupation)}
                  {candidate.age ? ` · ${candidate.age}` : ''}
                </ZText>
                <VerifiedBadge verified={candidate.idVerified} />
              </View>
            </View>
            {candidate.isDemo ? (
              <ZText variant="caption" color={colors.primary}>
                Fictional demo profile · not an actual member · identity is not verified
              </ZText>
            ) : null}
            <TraitRow label="Budget" value={budget} />
            <TraitRow label="Move-in" value={moveInPeriodLabel(candidate.moveInPeriod)} />
            {candidate.accommodationType ? (
              <TraitRow label="Looking for" value={accommodationTypeLabel(candidate.accommodationType)} />
            ) : null}
          </View>
        </Card>

        {/* Compatibility */}
        {result ? (
          <Card>
            <View style={{ gap: spacing.sm }}>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
                <ZText variant="subheading">Compatibility with you</ZText>
                <ZText variant="subheading" color={result.eligible ? colors.primary : colors.error}>
                  {result.eligible ? `${result.totalScore}% · ${scoreLabel(result.totalScore)}` : 'Filtered out'}
                </ZText>
              </View>
              {!result.eligible && result.hardConflicts.length > 0 ? (
                <View
                  style={{
                    padding: spacing.sm,
                    borderRadius: radius.md,
                    backgroundColor: colors.errorSurface,
                    borderWidth: 1,
                    borderColor: colors.error,
                    gap: 2,
                  }}
                >
                  <ZText variant="label" color={colors.error}>
                    HARD MISMATCHES
                  </ZText>
                  {result.hardConflicts.map((conflict) => (
                    <ZText key={conflict.code} variant="caption">
                      {`• ${conflict.label}`}
                    </ZText>
                  ))}
                  <ZText variant="caption" muted>
                    These sit above the weighted score — ZONEST removes such pairs from discovery entirely.
                  </ZText>
                </View>
              ) : null}
              <ScoreBreakdown result={result} />
              <ZText variant="caption" faint>
                {`Based on ${Math.round(result.completeness * 100)}% of the weighted comparison (the rest is unanswered and scored conservatively, never as a perfect match).`}
              </ZText>
            </View>
          </Card>
        ) : null}

        {/* Lifestyle answers (opted-in discovery data) */}
        <Card>
          <View style={{ gap: spacing.sm }}>
            <ZText variant="subheading">How they live</ZText>
            <TraitRow label="Sleep" value={optionLabel(SLEEP_SCHEDULES, lifestyle.sleepSchedule)} />
            <TraitRow label="Usually wakes" value={optionLabel(WAKE_BUCKETS, lifestyle.wakeBucket)} />
            <TraitRow
              label="Cleanliness"
              value={lifestyle.cleanliness != null ? `${lifestyle.cleanliness}/5 · ${CLEANLINESS_LABELS[lifestyle.cleanliness] ?? ''}` : 'Not stated'}
            />
            <TraitRow label="Study / work rhythm" value={optionLabel(STUDY_WORK_STYLES, lifestyle.studyWorkStyle)} />
            <TraitRow label="Food" value={optionLabel(FOOD_HABITS, lifestyle.foodHabit)} />
            <TraitRow label="Cooking" value={optionLabel(COOKING_FREQUENCIES, lifestyle.cookingFrequency)} />
            <TraitRow label="Smoking" value={optionLabel(SMOKING_OPTIONS, lifestyle.smoking)} />
            <TraitRow label="Drinking" value={optionLabel(DRINKING_OPTIONS, lifestyle.drinking)} />
            <TraitRow label="Guests" value={optionLabel(GUEST_FREQUENCIES, lifestyle.guestsFrequency)} />
            <TraitRow label="Social style" value={optionLabel(SOCIAL_STYLES, lifestyle.socialStyle)} />
            <TraitRow
              label="Noise comfort"
              value={lifestyle.noiseTolerance != null ? `${lifestyle.noiseTolerance}/5 · ${NOISE_LABELS[lifestyle.noiseTolerance] ?? ''}` : 'Not stated'}
            />
            <TraitRow label="Room sharing" value={optionLabel(SHARING_OPTIONS, lifestyle.sharingComfort)} />
            <TraitRow label="Has pets" value={lifestyle.hasPets == null ? 'Not stated' : lifestyle.hasPets ? 'Yes' : 'No'} />
          </View>
        </Card>

        {/* Intro: unlocked after mutual acceptance */}
        <Card>
          <View style={{ gap: spacing.sm }}>
            <ZText variant="subheading">In their words</ZText>
            {candidate.isDemo || connected ? (
              candidate.intro ? (
                <ZText variant="body">{candidate.intro}</ZText>
              ) : (
                <ZText variant="body" muted>
                  This member hasn’t written an intro yet.
                </ZText>
              )
            ) : (
              <View style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' }}>
                <Lock size={18} color={colors.warning} />
                <ZText variant="body" muted style={{ flex: 1 }}>
                  Intros unlock after you both accept a connection — so first impressions stay mutual and pressure-free.
                </ZText>
              </View>
            )}
          </View>
        </Card>

        {actions.error ? (
          <ZText variant="caption" color={colors.error} accessibilityLiveRegion="assertive">
            {actions.error}
          </ZText>
        ) : null}
      </ScrollView>

      {/* Sticky actions */}
      {candidate.isDemo ? (
        <View
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            padding: spacing.md,
            backgroundColor: colors.surface,
            borderTopWidth: 1,
            borderTopColor: colors.border,
          }}
        >
          <ZText variant="caption" muted>
            This sample profile is read-only. Messaging, connection requests, reports and blocks are disabled.
          </ZText>
        </View>
      ) : <View
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          paddingHorizontal: spacing.md,
          paddingTop: spacing.sm,
          paddingBottom: spacing.lg,
          backgroundColor: colors.surface,
          borderTopWidth: 1,
          borderTopColor: colors.border,
          flexDirection: 'row',
          flexWrap: 'wrap',
          gap: spacing.sm,
        }}
      >
        {lookup.state === 'none' ? (
          <Button
            title="Send connection request"
            onPress={() => actions.send(candidateId)}
            loading={actions.isBusy(candidateId)}
            accessibilityLabel={`Send a connection request to ${name}`}
            style={{ flex: 1 }}
          />
        ) : lookup.state === 'sent' ? (
          <>
            <View style={{ flex: 1, justifyContent: 'center' }}>
              <ZText variant="bodyMedium" color={colors.warning}>
                Waiting for {name.split(' ')[0]} to accept…
              </ZText>
            </View>
            <Button
              title="Cancel request"
              variant="secondary"
              onPress={() => connectionId && actions.remove(connectionId)}
              accessibilityLabel="Cancel this connection request"
            />
          </>
        ) : lookup.state === 'received' ? (
          <>
            <Button
              title="Accept connection"
              onPress={() => connectionId && actions.accept(connectionId)}
              loading={connectionId ? actions.isBusy(connectionId) : false}
              accessibilityLabel={`Accept connection from ${name}`}
              style={{ flex: 1 }}
            />
            <Button
              title="Decline"
              variant="secondary"
              onPress={() => connectionId && actions.remove(connectionId)}
              accessibilityLabel={`Decline connection from ${name}`}
            />
          </>
        ) : (
          <Button
            title={`Message ${name.split(' ')[0] ?? name}`}
            onPress={() => connectionId && router.push(`/chat/${connectionId}`)}
            accessibilityLabel={`Message ${name}`}
            style={{ flex: 1 }}
          />
        )}
      </View>}
      {!candidate.isDemo ? (
        <UserReportSheet
          visible={reportOpen}
          reportedUserId={candidateId}
          reportedName={name}
          connectionId={connectionId}
          userId={myUserId}
          onClose={() => setReportOpen(false)}
        />
      ) : null}
    </Screen>
  );
}
