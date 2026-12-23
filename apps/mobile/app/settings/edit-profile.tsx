import { router } from 'expo-router';
import { WifiOff } from 'lucide-react-native';
import { View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { EmptyState, Skeleton } from '@/components/ui/Controls';
import { Screen, ScreenHeader } from '@/components/ui/Screen';
import { useAuthStore } from '@/features/auth/authStore';
import { EditProfileForm } from '@/features/profile/EditProfileForm';
import { useProfileQuery } from '@/features/profile/useProfileQueries';
import { spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeContext';

export default function EditProfileRouteScreen() {
  const { colors } = useTheme();
  const user = useAuthStore((state) => state.user);
  const profileQuery = useProfileQuery(user?.id);
  const profile = profileQuery.data ?? null;

  return (
    <Screen>
      <ScreenHeader
        title="Edit profile"
        subtitle="Changes save to your ZONEST account."
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/profile'))}
      />

      {profileQuery.isPending ? (
        <View style={{ gap: spacing.lg }}>
          <Skeleton height={88} width={88} radius={44} />
          <Skeleton height={72} radius={16} />
          <Skeleton height={72} radius={16} />
          <Skeleton height={72} radius={16} />
        </View>
      ) : profileQuery.isError || !profile ? (
        <EmptyState
          icon={<WifiOff size={28} color={colors.warning} />}
          title="Couldn’t load your profile"
          message="Check your connection and retry. Your saved details are unchanged."
          action={
            <Button
              title="Retry"
              onPress={() => void profileQuery.refetch()}
              accessibilityLabel="Retry loading profile"
              style={{ alignSelf: 'stretch' }}
            />
          }
        />
      ) : (
        <EditProfileForm key={profile.updated_at} initial={profile} />
      )}
    </Screen>
  );
}
