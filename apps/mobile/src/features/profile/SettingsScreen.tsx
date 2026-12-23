import { useMutation } from '@tanstack/react-query';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import {
  Ban,
  Bell,
  ChevronRight,
  Download,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react-native';
import type { ReactNode } from 'react';
import { useState } from 'react';
import { Alert, Pressable, Share, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { SegmentedControl } from '@/components/ui/Controls';
import { Screen, ScreenHeader } from '@/components/ui/Screen';
import { ZText } from '@/components/ui/ZText';
import { useAuthStore } from '@/features/auth/authStore';
import { useMyBlocks, useMyVerification } from '@/features/trust/useTrustQueries';
import { deleteMyAccount, exportMyData, readableTrustError } from '@/services/trustService';
import { spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeContext';
import type { ThemePreference } from '@/theme/tokens';

import { SignOutButton } from './SignOutButton';
import { useProfileQuery } from './useProfileQueries';

function SettingsRow({
  icon,
  title,
  subtitle,
  onPress,
  accessibilityLabel,
}: {
  icon: ReactNode;
  title: string;
  subtitle?: string;
  onPress: () => void;
  accessibilityLabel: string;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm }}>
        {icon}
        <View style={{ flex: 1, gap: 2 }}>
          <ZText variant="bodyMedium">{title}</ZText>
          {subtitle ? (
            <ZText variant="caption" muted numberOfLines={1}>
              {subtitle}
            </ZText>
          ) : null}
        </View>
        <ChevronRight size={18} color={colors.textFaint} />
      </View>
    </Pressable>
  );
}

export function SettingsScreen() {
  const { colors } = useTheme();
  const { preference, setPreference } = useTheme();
  const user = useAuthStore((state) => state.user);
  const signOut = useAuthStore((state) => state.signOut);
  const userId = user?.id ?? null;
  const profileQuery = useProfileQuery(userId);
  const verificationQuery = useMyVerification(userId);
  const blocksQuery = useMyBlocks(userId);
  const appVersion = Constants.expoConfig?.version ?? '1.0.0';
  const [dataError, setDataError] = useState<string | null>(null);

  const isAdmin = profileQuery.data?.is_admin === true;
  const idVerified = profileQuery.data?.id_verified === true;
  const verificationStatus = idVerified
    ? 'ID verified'
    : verificationQuery.data?.status === 'pending'
      ? 'In review'
      : verificationQuery.data?.status === 'rejected'
        ? 'Not accepted — resubmit'
        : 'Not verified yet';
  const blockedCount = blocksQuery.data?.length ?? 0;

  const exportMutation = useMutation({
    mutationFn: () => exportMyData(userId as string),
    onSuccess: async (json) => {
      try {
        await Share.share({ title: 'Your ZONEST data', message: json });
      } catch {
        // User dismissed the share sheet — nothing to do.
      }
    },
    onError: (err) =>
      setDataError(readableTrustError(err, 'Couldn’t export your data. Please try again.')),
  });

  const deleteMutation = useMutation({
    mutationFn: () => deleteMyAccount(userId as string),
    onSuccess: async () => {
      await signOut();
    },
    onError: (err) =>
      setDataError(
        readableTrustError(
          err,
          'Couldn’t delete your account. Please try again or contact support.',
        ),
      ),
  });

  const confirmDelete = () => {
    Alert.alert(
      'Delete your account permanently?',
      'This permanently deletes your profile, listings, chats, groups, messages and saved homes. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete permanently',
          style: 'destructive',
          onPress: () => {
            setDataError(null);
            deleteMutation.mutate();
          },
        },
      ],
    );
  };

  return (
    <Screen>
      <ScreenHeader
        title="Settings"
        subtitle="Appearance, account and preferences"
        onBack={() => router.back()}
      />

      <View style={{ gap: spacing.sm }}>
        <ZText variant="label">Appearance</ZText>
        <SegmentedControl<ThemePreference>
          accessibilityLabel="Theme"
          options={[
            { label: 'Light', value: 'light' },
            { label: 'Dark', value: 'dark' },
            { label: 'System', value: 'system' },
          ]}
          value={preference}
          onChange={setPreference}
        />
        <ZText variant="caption" faint>
          Dark is the ZONEST default. Your choice is saved on this device.
        </ZText>
      </View>

      <Card>
        <ZText variant="subheading">Account</ZText>
        <View style={{ gap: spacing.xs, marginTop: spacing.sm }}>
          <ZText variant="bodyMedium" muted>
            {user?.email ?? 'No email on this session'}
          </ZText>
          {user?.email_confirmed_at ? (
            <ZText variant="caption" color={colors.success}>
              Email confirmed
            </ZText>
          ) : user ? (
            <ZText variant="caption" color={colors.warning}>
              Email not confirmed yet
            </ZText>
          ) : null}
        </View>
      </Card>

      <Card>
        <ZText variant="subheading">Safety & privacy</ZText>
        <View style={{ marginTop: spacing.sm }}>
          <SettingsRow
            icon={<ShieldCheck size={20} color={idVerified ? colors.success : colors.primary} />}
            title="Identity verification"
            subtitle={verificationStatus}
            onPress={() => router.push('/verify')}
            accessibilityLabel={`Identity verification, ${verificationStatus}`}
          />
          <SettingsRow
            icon={<Ban size={20} color={colors.primary} />}
            title="Blocked people"
            subtitle={blockedCount === 0 ? 'No one blocked' : `${blockedCount} blocked`}
            onPress={() => router.push('/blocked')}
            accessibilityLabel="Blocked people"
          />
          <SettingsRow
            icon={<Bell size={20} color={colors.primary} />}
            title="Notifications"
            subtitle="In-app inbox · push on supported builds"
            onPress={() => router.push('/notifications')}
            accessibilityLabel="Notifications inbox"
          />
          {isAdmin ? (
            <SettingsRow
              icon={<ShieldAlert size={20} color={colors.warning} />}
              title="Admin console"
              subtitle="Reports + ID verification queue"
              onPress={() => router.push('/admin')}
              accessibilityLabel="Admin console"
            />
          ) : null}
        </View>
      </Card>

      <Card>
        <ZText variant="subheading">Your data</ZText>
        <View style={{ gap: spacing.sm, marginTop: spacing.sm }}>
          <ZText variant="bodyMedium" muted>
            Export a copy of your profile, connections, messages and activity, or delete your
            account and everything attached to it.
          </ZText>
          {dataError ? (
            <ZText variant="caption" color={colors.error} accessibilityLiveRegion="assertive">
              {dataError}
            </ZText>
          ) : null}
          <Button
            title={exportMutation.isPending ? 'Preparing export…' : 'Export my data'}
            variant="secondary"
            leadingIcon={<Download size={16} color={colors.primary} />}
            onPress={() => {
              setDataError(null);
              exportMutation.mutate();
            }}
            loading={exportMutation.isPending}
            disabled={exportMutation.isPending || !userId}
            accessibilityLabel="Export my data"
          />
          <Button
            title={deleteMutation.isPending ? 'Deleting…' : 'Delete account'}
            variant="ghost"
            leadingIcon={<Trash2 size={16} color={colors.error} />}
            onPress={confirmDelete}
            loading={deleteMutation.isPending}
            disabled={deleteMutation.isPending || !userId}
            accessibilityLabel="Delete my account permanently"
          />
          <View style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' }}>
            <Lock size={14} color={colors.textFaint} style={{ marginTop: 2 }} />
            <ZText variant="caption" faint style={{ flex: 1 }}>
              Deletion removes your account and data from ZONEST servers immediately. Reports you
              filed remain in the moderation queue without your identity being shown to members.
            </ZText>
          </View>
        </View>
      </Card>

      <SignOutButton />

      <ZText variant="caption" faint align="center">
        {`ZONEST v${appVersion} · Find your home. Find your people.`}
      </ZText>
    </Screen>
  );
}
