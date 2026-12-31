import { router } from 'expo-router';
import {
  Bell,
  Bookmark,
  Building2,
  CalendarCheck,
  CheckCircle2,
  ChevronRight,
  Circle,
  Eye,
  Inbox,
  MapPin,
  MessageCircle,
  Palette,
  Pencil,
  ShieldCheck,
  Users,
  WifiOff,
  type LucideIcon,
} from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { Avatar } from '@/components/shared/Avatar';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Screen } from '@/components/ui/Screen';
import { EmptyState, Skeleton } from '@/components/ui/Controls';
import { ZText } from '@/components/ui/ZText';
import { useAuthStore } from '@/features/auth/authStore';
import { radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeContext';

import { SignOutButton } from './SignOutButton';
import { computeProfileCompletion } from './profileCompletion';
import { useProfileQuery, useUserPreferencesQuery } from './useProfileQueries';

function MenuRow({
  icon: Icon,
  label,
  value,
  onPress,
}: {
  icon: LucideIcon;
  label: string;
  value?: string;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        minHeight: 56,
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.sm,
        opacity: pressed ? 0.8 : 1,
      })}
    >
      <Icon size={20} color={colors.primary} />
      <ZText variant="bodyMedium" style={{ flex: 1 }}>
        {label}
      </ZText>
      {value ? (
        <ZText variant="bodyMedium" muted numberOfLines={1}>
          {value}
        </ZText>
      ) : null}
      <ChevronRight size={18} color={colors.textFaint} />
    </Pressable>
  );
}

function Divider() {
  const { colors } = useTheme();
  return <View style={{ height: 1, backgroundColor: colors.border, marginLeft: spacing.md + 36 }} />;
}

export function ProfileScreen() {
  const { colors } = useTheme();
  const user = useAuthStore((state) => state.user);
  const profileQuery = useProfileQuery(user?.id);
  const preferencesQuery = useUserPreferencesQuery(user?.id);
  const profile = profileQuery.data ?? null;
  const preferences = preferencesQuery.data ?? null;
  const isLoading = profileQuery.isLoading || preferencesQuery.isLoading;

  const displayName =
    profile?.full_name ??
    (typeof user?.user_metadata?.full_name === 'string'
      ? (user.user_metadata.full_name as string)
      : null);
  const completion = computeProfileCompletion(profile, preferences, displayName);

  if (isLoading) {
    return (
      <Screen extraBottomPadding={104}>
        <View style={{ alignItems: 'center', gap: spacing.md, paddingTop: spacing.lg }}>
          <Skeleton width={88} height={88} radius={44} />
          <Skeleton height={20} width="45%" />
          <Skeleton height={14} width="60%" />
        </View>
        <Skeleton height={120} radius={22} />
        <Skeleton height={160} radius={22} />
      </Screen>
    );
  }

  if ((profileQuery.isError || preferencesQuery.isError) && !profile) {
    return (
      <Screen extraBottomPadding={104}>
        <EmptyState
          icon={<WifiOff size={28} color={colors.warning} />}
          title="Profile is temporarily unavailable"
          message="Your account is safe. Check your connection and retry to load your profile details."
          action={
            <Button
              title="Retry"
              onPress={() => {
                void profileQuery.refetch();
                void preferencesQuery.refetch();
              }}
              accessibilityLabel="Retry loading profile"
            />
          }
        />
      </Screen>
    );
  }

  if (!user) {
    return (
      <Screen extraBottomPadding={104}>
        <Card>
          <View style={{ alignItems: 'center', gap: spacing.md, paddingVertical: spacing.lg }}>
            <ShieldCheck size={36} color={colors.primary} />
            <ZText variant="heading" align="center">
              Your profile, your space
            </ZText>
            <ZText variant="bodyMedium" muted align="center">
              You’re browsing as a guest. Sign in or create an account to manage your profile,
              listings, and roommate preferences.
            </ZText>
            <View style={{ width: '100%', gap: spacing.sm }}>
              <Button
                title="Sign in"
                onPress={() => router.push('/login')}
                accessibilityLabel="Sign in to your account"
              />
              <Button
                title="Create account"
                variant="secondary"
                onPress={() => router.push('/register')}
                accessibilityLabel="Create a ZONEST account"
              />
            </View>
          </View>
        </Card>
      </Screen>
    );
  }

  return (
    <Screen extraBottomPadding={104}>
      <Card padded={false} style={{ overflow: 'hidden' }}>
        <View
          style={{
            alignItems: 'center',
            gap: spacing.sm,
            padding: spacing.lg,
            backgroundColor: colors.surfaceElevated,
            borderBottomWidth: 1,
            borderBottomColor: colors.border,
          }}
        >
        <View
          style={{
            width: 104,
            height: 104,
            borderRadius: 52,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: `${colors.primary}12`,
            borderWidth: 1,
            borderColor: `${colors.primary}55`,
          }}
        >
          <Avatar uri={profile?.avatar_url} name={displayName ?? user?.email} size={88} />
        </View>
        <ZText variant="heading" align="center">
          {displayName ?? 'Your profile'}
        </ZText>
        {user?.email ? (
          <ZText variant="bodyMedium" muted align="center">
            {user.email}
          </ZText>
        ) : null}
        {profile?.city ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
            <MapPin size={14} color={colors.textFaint} />
            <ZText variant="caption" muted>
              {profile.city}
            </ZText>
          </View>
        ) : null}
        {profile?.intro ? (
          <ZText variant="bodyMedium" muted align="center" style={{ maxWidth: 320 }}>
            {profile.intro}
          </ZText>
        ) : (
          <ZText variant="bodyMedium" faint align="center">
            No introduction yet — add one so people know who you are.
          </ZText>
        )}
        </View>
      </Card>

      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
          {completion.percent === 100 ? (
            <CheckCircle2 size={28} color={colors.success} />
          ) : (
            <Circle size={28} color={colors.primary} />
          )}
          <View style={{ flex: 1 }}>
            <ZText variant="subheading">Profile is {completion.percent}% complete</ZText>
            <View
              style={{
                height: 8,
                borderRadius: radius.pill,
                backgroundColor: colors.surfacePressed,
                marginTop: spacing.sm,
                overflow: 'hidden',
              }}
            >
              <View
                style={{
                  width: `${completion.percent}%`,
                  height: '100%',
                  backgroundColor: colors.primary,
                  borderRadius: radius.pill,
                }}
              />
            </View>
          </View>
        </View>
        <View style={{ gap: spacing.xs, marginTop: spacing.md }}>
          {completion.fields.map((field) => (
            <View key={field.key} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
              {field.complete ? (
                <CheckCircle2 size={16} color={colors.success} />
              ) : (
                <Circle size={16} color={colors.textFaint} />
              )}
              <ZText variant="bodyMedium" muted={!field.complete}>
                {field.label}
              </ZText>
            </View>
          ))}
        </View>
      </Card>

      <View>
        <ZText variant="label" faint style={{ textTransform: 'uppercase', letterSpacing: 1 }}>
          Account
        </ZText>
        <Card padded={false} style={{ marginTop: spacing.sm }}>
          <MenuRow
            icon={Building2}
            label="My listings"
            onPress={() => router.push('/my-listings')}
          />
          <Divider />
          <MenuRow
            icon={Inbox}
            label="My enquiries"
            onPress={() => router.push('/enquiries')}
          />
          <Divider />
          <MenuRow
            icon={CalendarCheck}
            label="My visits"
            onPress={() => router.push('/visits')}
          />
          <Divider />
          <MenuRow
            icon={Bookmark}
            label="Saved homes"
            onPress={() => router.push('/saved')}
          />
          <Divider />
          <MenuRow
            icon={Users}
            label="Roommate profile"
            onPress={() => router.push('/lifestyle')}
          />
          <Divider />
          <MenuRow
            icon={MessageCircle}
            label="Roommate connections"
            onPress={() => router.push('/connections')}
          />
          <Divider />
          <MenuRow
            icon={Pencil}
            label="Edit profile"
            onPress={() => router.push('/settings/edit-profile')}
          />
          <Divider />
          <MenuRow
            icon={Palette}
            label="Appearance & settings"
            onPress={() => router.push('/settings')}
          />
          <Divider />
          <MenuRow
            icon={Bell}
            label="Notifications"
            onPress={() => router.push('/notifications')}
          />
        </Card>
      </View>

      <Card>
        <View style={{ flexDirection: 'row', gap: spacing.md }}>
          <ShieldCheck size={22} color={colors.primary} />
          <View style={{ flex: 1, gap: spacing.xs }}>
            <ZText variant="subheading">Your privacy</ZText>
            <ZText variant="bodyMedium" muted>
              Your email and phone never appear in discovery. From Phase 3,
              roommate details stay hidden until both people accept a
              connection — and you can hide your profile any time.
            </ZText>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
              <Eye size={14} color={colors.textFaint} />
              <ZText variant="caption" faint>
                Phase 1 profile — visibility controls arrive with roommate discovery.
              </ZText>
            </View>
          </View>
        </View>
      </Card>

      <SignOutButton />
    </Screen>
  );
}
