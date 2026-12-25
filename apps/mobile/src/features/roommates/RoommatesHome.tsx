import { useRouter } from 'expo-router';
import { Eye, EyeOff, Inbox, ServerOff, Sparkles, Users } from 'lucide-react-native';
import { useMemo } from 'react';
import { FlatList, Pressable, RefreshControl, View } from 'react-native';

import { CandidateCard } from '@/components/roommate/CandidateCard';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState, Skeleton } from '@/components/ui/Controls';
import { Screen } from '@/components/ui/Screen';
import { ZText } from '@/components/ui/ZText';
import { BACKEND_NOT_CONFIGURED_MESSAGE, isSupabaseConfigured } from '@/constants/config';
import { useAuthStore } from '@/features/auth/authStore';
import { lifestyleCompleteness, rankCandidates } from './compatibility';
import { lookupConnection } from './connectionState';
import {
  useConnections,
  useDiscoveryCandidates,
  useMyCompatibilityInputs,
  useMyLifestyle,
} from './useRoommateQueries';
import { useConnectionActions } from './useConnectionActions';
import { radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeContext';
import { DEMO_MODE_ENABLED, DEMO_ROOMMATES, DEMO_VIEWER_INPUTS } from '@/demo/demoData';

export function RoommatesHome() {
  const { colors } = useTheme();
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const userId = user?.id ?? null;

  const lifestyleQuery = useMyLifestyle(userId);
  const candidatesQuery = useDiscoveryCandidates(userId);
  const connectionsQuery = useConnections(userId);
  const myInputs = useMyCompatibilityInputs(userId);
  const matchInputs = myInputs ?? (!userId && DEMO_MODE_ENABLED ? DEMO_VIEWER_INPUTS : null);
  const actions = useConnectionActions(userId);

  const connections = connectionsQuery.data ?? [];
  const receivedPending = connections.filter(
    (connection) => connection.status === 'pending' && connection.addresseeId === userId,
  );
  const unreadTotal = connections.reduce((sum, connection) => sum + connection.unreadCount, 0);
  const connectedCount = connections.filter((connection) => connection.status === 'accepted').length;

  const lifestyle = lifestyleQuery.data ?? null;
  const completeness = lifestyle
    ? lifestyleCompleteness({
        sleepSchedule: lifestyle.sleepSchedule,
        wakeBucket: lifestyle.wakeBucket,
        cleanliness: lifestyle.cleanliness,
        studyWorkStyle: lifestyle.studyWorkStyle,
        foodHabit: lifestyle.foodHabit,
        cookingFrequency: lifestyle.cookingFrequency,
        smoking: lifestyle.smoking,
        drinking: lifestyle.drinking,
        guestsFrequency: lifestyle.guestsFrequency,
        socialStyle: lifestyle.socialStyle,
        noiseTolerance: lifestyle.noiseTolerance,
        sharingComfort: lifestyle.sharingComfort,
        hasPets: lifestyle.hasPets,
        petAllergy: lifestyle.petAllergy,
        occupation: lifestyle.occupation,
      })
    : 0;
  const showInDiscovery = lifestyle?.showInDiscovery ?? false;

  const ranked = useMemo(() => {
    if (!matchInputs) return [];
    const realCandidates = candidatesQuery.data ?? [];
    const candidates = DEMO_MODE_ENABLED
      ? [...DEMO_ROOMMATES, ...realCandidates.filter((candidate) => !candidate.isDemo)]
      : realCandidates;
    return rankCandidates(matchInputs, candidates);
  }, [matchInputs, candidatesQuery.data]);

  const refresh = () => {
    void candidatesQuery.refetch();
    void connectionsQuery.refetch();
    void lifestyleQuery.refetch();
  };

  if (!isSupabaseConfigured && !DEMO_MODE_ENABLED) {
    return (
      <Screen>
        <View style={{ padding: spacing.md }}>
          <EmptyState
            icon={<ServerOff size={28} color={colors.warning} />}
            title="Backend not connected yet"
            message={BACKEND_NOT_CONFIGURED_MESSAGE}
          />
        </View>
      </Screen>
    );
  }

  if (!userId && !DEMO_MODE_ENABLED) {
    return (
      <Screen>
        <View style={{ padding: spacing.md }}>
          <EmptyState
            icon={<Users size={28} color={colors.primary} />}
            title="Sign in to find roommates"
            message="Roommate discovery matches real ZONEST members by lifestyle — your profile stays private until you opt into discovery, and messaging unlocks only when both of you accept a connection."
            action={<Button title="Sign in" onPress={() => router.push('/(auth)/login')} />}
          />
        </View>
      </Screen>
    );
  }

  const loading = Boolean(userId &&
    (candidatesQuery.isLoading || connectionsQuery.isLoading || lifestyleQuery.isLoading));

  return (
    <Screen scrollable={false} edges={['top', 'left', 'right']}>
      <FlatList
        data={ranked}
        keyExtractor={(entry) => entry.candidate.userId}
        contentContainerStyle={{ padding: spacing.md, paddingBottom: 120, gap: spacing.md }}
        refreshControl={<RefreshControl refreshing={false} onRefresh={refresh} tintColor={colors.primary} />}
        ListHeaderComponent={
          <View style={{ gap: spacing.md }}>
            <Card padded>
              <View style={{ gap: spacing.xs }}>
                <ZText variant="caption" color={colors.primary}>COMPATIBILITY-FIRST DISCOVERY</ZText>
                <ZText variant="heading">Find your people</ZText>
                <ZText variant="bodyMedium" muted>
                  Matched by how you actually live — sleep, cleanliness, budget, food — not just photos.
                </ZText>
              </View>
            </Card>

            {/* My discovery status */}
            {userId ? <Card>
              <View style={{ gap: spacing.sm }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                  {showInDiscovery ? (
                    <Eye size={20} color={colors.success} />
                  ) : (
                    <EyeOff size={20} color={colors.warning} />
                  )}
                  <ZText variant="subheading" style={{ flex: 1 }}>
                    {showInDiscovery ? 'You’re visible in discovery' : 'You’re hidden right now'}
                  </ZText>
                  <ZText variant="caption" muted>
                    {`${Math.round(completeness * 100)}% complete`}
                  </ZText>
                </View>
                <View
                  style={{ height: 8, borderRadius: radius.pill, backgroundColor: colors.surfaceElevated, overflow: 'hidden' }}
                >
                  <View
                    style={{
                      width: `${Math.round(completeness * 100)}%`,
                      height: '100%',
                      borderRadius: radius.pill,
                      backgroundColor: colors.primary,
                    }}
                  />
                </View>
                <ZText variant="caption" muted>
                  {showInDiscovery
                    ? 'Only people who opted into discovery can see your lifestyle profile. Complete answers make your matches far more accurate.'
                    : 'Turn on visibility in your lifestyle profile so compatible people can find you. You can browse either way.'}
                </ZText>
                <Button
                  title={lifestyle ? 'Edit lifestyle profile' : 'Create lifestyle profile'}
                  variant="secondary"
                  onPress={() => router.push('/lifestyle')}
                  accessibilityLabel="Edit your roommate lifestyle profile"
                />
              </View>
            </Card> : (
              <Card>
                <View style={{ gap: spacing.sm }}>
                  <ZText variant="caption" color={colors.primary}>SAMPLE MATCHING</ZText>
                  <ZText variant="bodyMedium">
                    Scores use the real ZONEST compatibility algorithm against a clearly fictional Vadodara demo profile.
                  </ZText>
                  <Button title="Sign in to personalise matches" variant="secondary" onPress={() => router.push('/(auth)/login')} />
                </View>
              </Card>
            )}

            {/* Connections entry */}
            {userId ? <Pressable
              accessibilityLabel={`Connections, ${receivedPending.length} requests waiting, ${unreadTotal} unread messages`}
              accessibilityRole="button"
              onPress={() => router.push('/connections')}
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: spacing.md,
                padding: spacing.md,
                borderRadius: radius.lg,
                backgroundColor: colors.surface,
                borderWidth: 1,
                borderColor: colors.border,
                opacity: pressed ? 0.85 : 1,
              })}
            >
              <Inbox size={22} color={colors.primary} />
              <View style={{ flex: 1 }}>
                <ZText variant="subheading">Connections & messages</ZText>
                <ZText variant="caption" muted>
                  {receivedPending.length > 0
                    ? `${receivedPending.length} request${receivedPending.length === 1 ? '' : 's'} waiting for you`
                    : connectedCount > 0
                      ? `${connectedCount} connected`
                      : 'Requests and chats after mutual acceptance'}
                </ZText>
              </View>
              {unreadTotal > 0 || receivedPending.length > 0 ? (
                <View
                  style={{
                    minWidth: 24,
                    height: 24,
                    paddingHorizontal: 7,
                    borderRadius: radius.pill,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: colors.error,
                  }}
                >
                  <ZText variant="caption" color={colors.onPrimary} style={{ fontSize: 12, lineHeight: 16 }}>
                    {unreadTotal + receivedPending.length}
                  </ZText>
                </View>
              ) : null}
            </Pressable> : null}

            {actions.error ? (
              <ZText variant="caption" color={colors.error} accessibilityLiveRegion="assertive">
                {actions.error}
              </ZText>
            ) : null}
            {candidatesQuery.isError && ranked.length > 0 ? (
              <Card>
                <View style={{ gap: spacing.xs }}>
                  <ZText variant="bodyMedium" color={colors.warning}>Live roommate profiles could not be loaded</ZText>
                  <ZText variant="caption" muted>
                    Sample profiles are still shown. Try again to load opted-in ZONEST members.
                  </ZText>
                  <Button title="Retry live profiles" variant="secondary" onPress={() => void candidatesQuery.refetch()} />
                </View>
              </Card>
            ) : null}

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
              <Sparkles size={18} color={colors.primary} />
              <ZText variant="subheading">People who fit how you live</ZText>
            </View>
            <ZText variant="caption" muted>
              Hard mismatches (different city, no budget overlap, smoking/pet conflicts) are filtered out first; the rest are ranked by an explainable compatibility score.
            </ZText>
          </View>
        }
        ListEmptyComponent={
          loading ? (
            <View style={{ gap: spacing.md }}>
              <Skeleton height={210} radius={radius.lg} />
              <Skeleton height={210} radius={radius.lg} />
            </View>
          ) : candidatesQuery.isError ? (
            <EmptyState
              icon={<Sparkles size={28} color={colors.error} />}
              title="Couldn’t load matches"
              message="Something went wrong while loading people. Check your connection and try again."
              action={<Button title="Try again" onPress={refresh} />}
            />
          ) : !userId && ranked.length === 0 ? (
            <EmptyState
              icon={<Users size={28} color={colors.primary} />}
              title="No compatible sample matches"
              message="The sample profiles have all been filtered by the same hard-conflict rules used for real discovery."
            />
          ) : (candidatesQuery.data?.length ?? 0) === 0 && DEMO_ROOMMATES.length === 0 ? (
            <EmptyState
              icon={<Users size={28} color={colors.primary} />}
              title="No one is in discovery yet"
              message="Roommate discovery only ever shows people who opted in — never sample profiles. As ZONEST grows around Parul University & Vadodara, compatible people will appear here."
              action={<Button title="Check my visibility" variant="secondary" onPress={() => router.push('/lifestyle')} />}
            />
          ) : (
            <EmptyState
              icon={<Users size={28} color={colors.primary} />}
              title="Everyone was filtered out"
              message="The people in discovery so far all hit a hard mismatch with your profile (city, budget overlap, smoking or pet rules). Completing your lifestyle answers and widening your budget range in your profile preferences can surface more matches."
              action={<Button title="Edit lifestyle profile" variant="secondary" onPress={() => router.push('/lifestyle')} />}
            />
          )
        }
        renderItem={({ item }) => {
          const lookup = lookupConnection(item.candidate.userId, userId, connections);
          const connectionId = lookup.connection?.id ?? null;
          return (
            <CandidateCard
              candidate={item.candidate}
              result={item.result}
              connectionState={lookup.state}
              busy={actions.isBusy(item.candidate.userId) || (connectionId ? actions.isBusy(connectionId) : false)}
              onView={() => router.push(`/roommate/${item.candidate.userId}`)}
              onSendRequest={() => actions.send(item.candidate.userId)}
              onAccept={() => connectionId && actions.accept(connectionId)}
              onDecline={() => connectionId && actions.remove(connectionId)}
              onCancel={() => connectionId && actions.remove(connectionId)}
              onMessage={() => connectionId && router.push(`/chat/${connectionId}`)}
            />
          );
        }}
      />
    </Screen>
  );
}
