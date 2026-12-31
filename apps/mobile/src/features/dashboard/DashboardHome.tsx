import { router, type Href } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Image as ExpoImage } from 'expo-image';
import {
  Bell,
  Bookmark,
  Building2,
  ChevronRight,
  Clock3,
  Home,
  MapPin,
  Search,
  Sparkles,
  Users,
  UsersRound,
  Wallet,
  type LucideIcon,
} from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { Avatar } from '@/components/shared/Avatar';
import { IconButton } from '@/components/shared/IconButton';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Screen } from '@/components/ui/Screen';
import { Skeleton } from '@/components/ui/Controls';
import { ZText } from '@/components/ui/ZText';
import { useAuthStore } from '@/features/auth/authStore';
import {
  accommodationTypeLabel,
  intentionLabel,
} from '@/constants/onboarding';
import {
  computeProfileCompletion,
  firstNameOf,
  greetingForHour,
} from '@/features/profile/profileCompletion';
import { useProfileQuery, useUserPreferencesQuery } from '@/features/profile/useProfileQueries';
import { useUnreadNotificationCount } from '@/features/notifications/useNotificationQueries';
import { registerPushToken } from '@/services/notificationService';
import { radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeContext';
import { GlassSurface } from '@/components/ui/GlassSurface';
import { PropertyArtwork } from '@/components/property/PropertyArtwork';
import { DEMO_MODE_ENABLED, DEMO_BADGE, DEMO_PROPERTIES } from '@/demo/demoData';

function CompletionRing({ percent }: { percent: number }) {
  const { colors } = useTheme();
  const size = 64;
  const strokeWidth = 6;
  const circleRadius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * circleRadius;
  const filled = (percent / 100) * circumference;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ transform: [{ rotate: '-90deg' }] }}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={circleRadius}
          stroke={colors.surfacePressed}
          strokeWidth={strokeWidth}
          fill="none"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={circleRadius}
          stroke={colors.primary}
          strokeWidth={strokeWidth}
          fill="none"
          strokeDasharray={`${filled} ${circumference}`}
          strokeLinecap="round"
        />
      </Svg>
      <View style={{ position: 'absolute' }}>
        <ZText variant="label">{`${percent}%`}</ZText>
      </View>
    </View>
  );
}

interface QuickAction {
  title: string;
  description: string;
  phase: string;
  icon: LucideIcon;
  route: string;
}

const QUICK_ACTIONS: QuickAction[] = [
  {
    title: 'Explore homes',
    description: 'Rentals listed directly by owners — no brokers.',
    phase: 'Live now',
    icon: Building2,
    route: '/discover',
  },
  {
    title: 'Find roommates',
    description: 'People whose lifestyle actually fits yours.',
    phase: 'Live now',
    icon: Users,
    route: '/roommates',
  },
  {
    title: 'Start a group',
    description: 'House-hunt together with a shared budget.',
    phase: 'Phase 4',
    icon: UsersRound,
    route: '/groups',
  },
];

export function DashboardHome() {
  const { colors } = useTheme();
  const [sampleImageUnavailable, setSampleImageUnavailable] = useState(false);
  const user = useAuthStore((state) => state.user);
  const profileQuery = useProfileQuery(user?.id);
  const unreadNotifications = useUnreadNotificationCount(user?.id);

  // Best-effort push registration (dev builds only; honest no-op in
  // Expo Go / when permission is denied — see notificationService).
  useEffect(() => {
    if (user?.id) {
      void registerPushToken(user.id).catch(() => undefined);
    }
  }, [user?.id]);
  const preferencesQuery = useUserPreferencesQuery(user?.id);

  const profile = profileQuery.data ?? null;
  const preferences = preferencesQuery.data ?? null;
  const displayName =
    profile?.full_name ??
    (typeof user?.user_metadata?.full_name === 'string'
      ? (user.user_metadata.full_name as string)
      : null);
  const firstName = firstNameOf(displayName);
  const completion = computeProfileCompletion(profile, preferences, displayName);
  const missingLabels = completion.fields
    .filter((field) => !field.complete)
    .slice(0, 2)
    .map((field) => field.label);
  const isLoading = profileQuery.isLoading || preferencesQuery.isLoading;
  const sampleProperty = DEMO_PROPERTIES[0];

  return (
    <Screen extraBottomPadding={104}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
        <Pressable
          accessibilityLabel="Open your profile"
          accessibilityRole="button"
          onPress={() => router.push('/profile')}
        >
          <Avatar uri={profile?.avatar_url} name={displayName ?? user?.email} size={48} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <ZText variant="caption" faint>
            {greetingForHour(new Date().getHours())}
            {firstName ? `, ${firstName}` : ''}
          </ZText>
          <ZText variant="subheading" numberOfLines={1}>
            Your next chapter starts here.
          </ZText>
        </View>
        <IconButton
          accessibilityLabel="Notifications"
          onPress={() => router.push('/notifications')}
          badgeCount={unreadNotifications.data ?? 0}
          icon={<Bell size={20} color={colors.text} />}
        />
      </View>

      <LinearGradient
        colors={[colors.surfaceElevated, colors.surface, colors.background]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          borderRadius: 28,
          borderWidth: 1,
          borderColor: colors.border,
          padding: spacing.lg,
          gap: spacing.md,
          overflow: 'hidden',
        }}
      >
        <View
          style={{
            position: 'absolute',
            right: -38,
            top: -42,
            width: 150,
            height: 150,
            borderRadius: 75,
            backgroundColor: `${colors.primary}12`,
          }}
        />
        <View style={{ gap: 4 }}>
          <ZText variant="caption" color={colors.primary}>CURATED FOR YOU</ZText>
          <ZText variant="display">Choose your
            <ZText variant="display" color={colors.primary}> next space.</ZText>
          </ZText>
        </View>
        <Pressable
          accessibilityRole="search"
          accessibilityLabel="Search homes and roommates"
          onPress={() => sampleProperty && router.push(`/property/${sampleProperty.id}`)}
          style={({ pressed }) => ({
            minHeight: 56,
            borderRadius: radius.pill,
            backgroundColor: colors.background,
            borderWidth: 1,
            borderColor: colors.border,
            paddingHorizontal: spacing.md,
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.sm,
            opacity: pressed ? 0.85 : 1,
          })}
        >
          <Search size={20} color={colors.textMuted} />
          <ZText variant="bodyMedium" muted style={{ flex: 1 }}>Search homes, locations…</ZText>
          <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}>
            <ChevronRight size={18} color={colors.onPrimary} />
          </View>
        </Pressable>
      </LinearGradient>

      {DEMO_MODE_ENABLED ? (
        <GlassSurface intensity="primary">
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View style={{ flex: 1, gap: 2 }}>
              <ZText variant="caption" color={colors.primary}>FEATURED IN VADODARA</ZText>
              <ZText variant="subheading">Sample homes, ready to explore</ZText>
            </View>
            <View style={{ paddingHorizontal: spacing.sm, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: colors.primary }}>
              <ZText variant="caption" color={colors.onPrimary} style={{ fontSize: 10 }}>{DEMO_BADGE}</ZText>
            </View>
          </View>
          <View style={{ height: 180, marginTop: spacing.md, borderRadius: radius.lg, overflow: 'hidden' }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Explore sample property"
              onPress={() => router.push('/discover')}
              style={{ flex: 1 }}
            >
              <View style={{ flex: 1, backgroundColor: colors.surfacePressed }}>
                {sampleProperty?.cover_image_url && !sampleImageUnavailable ? (
                  <ExpoImage
                    source={{ uri: sampleProperty.cover_image_url }}
                    style={{ width: '100%', height: '100%' }}
                    contentFit="cover"
                    transition={250}
                    onError={() => setSampleImageUnavailable(true)}
                    accessibilityLabel="Sample home in Vadodara"
                  />
                ) : (
                  <PropertyArtwork label="ILLUSTRATIVE SAMPLE · VADODARA" />
                )}
                <View
                  style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 92, padding: spacing.md, justifyContent: 'flex-end', backgroundColor: '#080A0DCC' }}
                >
                  <ZText variant="subheading" color="#F5F7F2">{sampleProperty?.title ?? 'Sample home'}</ZText>
                  <ZText variant="caption" color="#929AA5">{sampleProperty?.locality ?? 'Vadodara'} · ₹{(sampleProperty?.rent_monthly ?? 0).toLocaleString('en-IN')}/month</ZText>
                </View>
              </View>
            </Pressable>
          </View>
        </GlassSurface>
      ) : null}

      {isLoading ? (
        <Card>
          <View style={{ flexDirection: 'row', gap: spacing.md, alignItems: 'center' }}>
            <Skeleton width={64} height={64} radius={32} />
            <View style={{ flex: 1, gap: spacing.sm }}>
              <Skeleton height={16} width="70%" />
              <Skeleton height={14} width="50%" />
            </View>
          </View>
        </Card>
      ) : completion.percent < 100 ? (
        <Card>
          <View style={{ flexDirection: 'row', gap: spacing.md, alignItems: 'center' }}>
            <CompletionRing percent={completion.percent} />
            <View style={{ flex: 1, gap: 4 }}>
              <ZText variant="subheading">Profile {completion.percent}% complete</ZText>
              <ZText variant="bodyMedium" muted>
                {missingLabels.length > 0
                  ? `Still to add: ${missingLabels.join(' · ')}`
                  : 'Almost there.'}
              </ZText>
            </View>
          </View>
          <Button
            title="Complete your profile"
            variant="secondary"
            onPress={() => router.push('/profile')}
            style={{ marginTop: spacing.md }}
            accessibilityLabel="Complete your profile"
          />
        </Card>
      ) : (
        <Card>
          <View style={{ flexDirection: 'row', gap: spacing.md, alignItems: 'center' }}>
            <Sparkles size={22} color={colors.primary} />
            <ZText variant="bodyMedium" style={{ flex: 1 }}>
              Profile complete — you’re ready for discovery when each phase
              opens.
            </ZText>
          </View>
        </Card>
      )}

      <View style={{ gap: spacing.md }}>
        <ZText variant="heading">Start here</ZText>
        {QUICK_ACTIONS.map((action) => {
          const Icon = action.icon;
          return (
            <Pressable
              key={action.route}
              accessibilityLabel={`${action.title}, ${action.phase}`}
              accessibilityRole="button"
              onPress={() => router.push(action.route as Href)}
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
              <View
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: radius.md,
                  backgroundColor: colors.surfaceElevated,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Icon size={24} color={colors.primary} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <ZText variant="subheading">{action.title}</ZText>
                <ZText variant="caption" muted>
                  {action.description}
                </ZText>
              </View>
              <View
                style={{
                  paddingHorizontal: spacing.sm,
                  paddingVertical: 4,
                  borderRadius: radius.pill,
                  backgroundColor: colors.surfaceElevated,
                  borderWidth: 1,
                  borderColor: colors.border,
                }}
              >
                <ZText variant="caption" color={colors.primary} style={{ fontSize: 11 }}>
                  {action.phase}
                </ZText>
              </View>
              <ChevronRight size={18} color={colors.textFaint} />
            </Pressable>
          );
        })}
      </View>

      {preferences && preferences.intentions.length > 0 ? (
        <Card>
          <ZText variant="subheading">You’re here to</ZText>
          <View style={{ marginTop: spacing.sm, gap: spacing.xs }}>
            {preferences.intentions.map((intention) => (
              <ZText key={intention} variant="bodyMedium" muted>
                {`• ${intentionLabel(intention)}`}
              </ZText>
            ))}
          </View>
          <View style={{ marginTop: spacing.md, gap: spacing.xs }}>
            {preferences.preferred_city ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
                <MapPin size={14} color={colors.textFaint} />
                <ZText variant="caption" muted>
                  {preferences.preferred_city}
                  {preferences.preferred_locality ? ` · ${preferences.preferred_locality}` : ''}
                </ZText>
              </View>
            ) : null}
            {preferences.budget_max_monthly != null ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
                <Wallet size={14} color={colors.textFaint} />
                <ZText variant="caption" muted>
                  {`Up to ₹${Number(preferences.budget_max_monthly).toLocaleString('en-IN')} / month${
                    preferences.accommodation_type
                      ? ` · ${accommodationTypeLabel(preferences.accommodation_type)}`
                      : ''
                  }`}
                </ZText>
              </View>
            ) : null}
          </View>
        </Card>
      ) : null}

      <Pressable
        accessibilityLabel="Saved properties"
        accessibilityRole="button"
        onPress={() => router.push('/saved')}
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
        <Bookmark size={22} color={colors.primary} />
        <View style={{ flex: 1 }}>
          <ZText variant="subheading">Saved homes</ZText>
          <ZText variant="caption" muted>
            Everything you shortlist will live here.
          </ZText>
        </View>
        <ChevronRight size={18} color={colors.textFaint} />
      </Pressable>

      <Pressable
        accessibilityLabel="My listings"
        accessibilityRole="button"
        onPress={() => router.push('/my-listings')}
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
        <Building2 size={22} color={colors.primary} />
        <View style={{ flex: 1 }}>
          <ZText variant="subheading">My listings</ZText>
          <ZText variant="caption" muted>
            Offer a room or home — broker-free, with transparent costs.
          </ZText>
        </View>
        <ChevronRight size={18} color={colors.textFaint} />
      </Pressable>

      <Card>
        <View style={{ flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' }}>
          <Clock3 size={22} color={colors.primary} />
          <View style={{ flex: 1, gap: 4 }}>
            <ZText variant="subheading">Recent activity</ZText>
            <ZText variant="bodyMedium" muted>
              No activity yet. Enquiries, visit updates, connection requests
              and group decisions will appear here as each phase ships — we
              won’t invent activity to fill the space.
            </ZText>
          </View>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: spacing.md }}>
          <Home size={14} color={colors.textFaint} />
          <ZText variant="caption" faint>
            Find your home. Find your people.
          </ZText>
        </View>
      </Card>
    </Screen>
  );
}
