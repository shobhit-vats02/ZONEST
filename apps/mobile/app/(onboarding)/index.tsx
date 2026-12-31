import { WifiOff } from 'lucide-react-native';
import { useEffect, useRef } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { EmptyState, Skeleton } from '@/components/ui/Controls';
import { Screen, ScreenHeader } from '@/components/ui/Screen';
import { useAuthStore } from '@/features/auth/authStore';
import { OnboardingWizard } from '@/features/onboarding/OnboardingWizard';
import {
  useOnboardingDraftHydrated,
  useOnboardingStore,
} from '@/features/onboarding/onboardingStore';
import { SignOutButton } from '@/features/profile/SignOutButton';
import {
  useProfileQuery,
  useUserPreferencesQuery,
} from '@/features/profile/useProfileQueries';
import { spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeContext';

/**
 * Onboarding entry gate: waits for the server profile so the wizard's
 * forms initialise from real data, hydrates the resumable local draft
 * once per sign-in, and only then mounts the wizard.
 */
export default function OnboardingScreen() {
  const { colors } = useTheme();
  const user = useAuthStore((state) => state.user);
  const draftHydrated = useOnboardingDraftHydrated();
  const hydrateFromServer = useOnboardingStore((state) => state.hydrateFromServer);
  const profileQuery = useProfileQuery(user?.id);
  const preferencesQuery = useUserPreferencesQuery(user?.id);
  const hydratedForRef = useRef<string | null>(null);

  const isLoading = profileQuery.isPending || preferencesQuery.isPending;
  const hasError = profileQuery.isError || preferencesQuery.isError;

  useEffect(() => {
    if (!user || !draftHydrated || isLoading || hasError) return;
    if (hydratedForRef.current === user.id) return;
    hydratedForRef.current = user.id;
    hydrateFromServer(profileQuery.data ?? null, preferencesQuery.data ?? null);
  }, [
    user,
    draftHydrated,
    isLoading,
    hasError,
    profileQuery.data,
    preferencesQuery.data,
    hydrateFromServer,
  ]);

  if (hasError) {
    return (
      <Screen>
        <ScreenHeader title="Setting up your profile" />
        <EmptyState
          icon={<WifiOff size={28} color={colors.warning} />}
          title="We couldn’t load your details"
          message="Your draft is safe on this device. Check your connection, then retry — or sign out and back in."
          action={
            <View style={{ gap: spacing.md, alignSelf: 'stretch' }}>
              <Button
                title="Retry"
                onPress={() => {
                  void profileQuery.refetch();
                  void preferencesQuery.refetch();
                }}
                accessibilityLabel="Retry loading profile"
              />
              <SignOutButton />
            </View>
          }
        />
      </Screen>
    );
  }

  if (!draftHydrated || isLoading) {
    return (
      <Screen>
        <ScreenHeader
          title="Setting up your profile"
          subtitle={draftHydrated ? 'Loading your saved details…' : 'Restoring your saved draft…'}
        />
        <Skeleton height={88} radius={22} />
        <Skeleton height={64} radius={22} />
        <Skeleton height={64} radius={22} />
        <Skeleton height={56} radius={28} />
      </Screen>
    );
  }

  return (
    <Screen>
      <OnboardingWizard />
    </Screen>
  );
}
