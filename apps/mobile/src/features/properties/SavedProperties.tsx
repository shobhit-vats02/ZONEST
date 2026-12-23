import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { ArrowLeftRight, Bookmark, ServerOff } from 'lucide-react-native';
import { useMemo } from 'react';
import { FlatList, Pressable, View } from 'react-native';

import { PropertyCard } from '@/components/property/PropertyCard';
import { Button } from '@/components/ui/Button';
import { EmptyState, Skeleton } from '@/components/ui/Controls';
import { Screen, ScreenHeader } from '@/components/ui/Screen';
import { ZText } from '@/components/ui/ZText';
import { BACKEND_NOT_CONFIGURED_MESSAGE, isSupabaseConfigured } from '@/constants/config';
import { useAuthStore } from '@/features/auth/authStore';
import { MAX_COMPARE_ITEMS, useCompareStore } from '@/features/properties/compareStore';
import { useSavedPropertyIds } from '@/features/properties/usePropertyQueries';
import { fetchSavedProperties, toggleSavedProperty } from '@/services/propertyService';
import { radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeContext';

export function SavedProperties() {
  const { colors } = useTheme();
  const router = useRouter();
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const userId = user?.id ?? null;

  const savedQuery = useQuery({
    queryKey: ['saved-properties', userId],
    queryFn: () => fetchSavedProperties(userId as string),
    enabled: Boolean(userId) && isSupabaseConfigured,
  });
  const savedIdsQuery = useSavedPropertyIds(userId);
  const savedIds = useMemo(() => new Set(savedIdsQuery.data ?? []), [savedIdsQuery.data]);

  const compareIds = useCompareStore((state) => state.ids);
  const toggleCompare = useCompareStore((state) => state.toggle);

  const unsaveMutation = useMutation({
    mutationFn: (propertyId: string) => toggleSavedProperty(userId as string, propertyId, true),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ['saved-properties', userId] });
      void queryClient.invalidateQueries({ queryKey: ['saved-property-ids', userId] });
    },
  });

  const back = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/discover'));

  return (
    <Screen scrollable={false} edges={['top', 'left', 'right']}>
      <View style={{ paddingHorizontal: spacing.md }}>
        <ScreenHeader title="Saved homes" onBack={back} />
      </View>

      {!isSupabaseConfigured ? (
        <View style={{ padding: spacing.md }}>
          <EmptyState
            icon={<ServerOff size={28} color={colors.warning} />}
            title="Backend not connected yet"
            message={BACKEND_NOT_CONFIGURED_MESSAGE}
          />
        </View>
      ) : !userId ? (
        <View style={{ padding: spacing.md }}>
          <EmptyState
            icon={<Bookmark size={28} color={colors.primary} />}
            title="Sign in to see saved homes"
            message="Saved homes live on your ZONEST account so they follow you across devices."
            action={<Button title="Sign in" onPress={() => router.push('/(auth)/login')} />}
          />
        </View>
      ) : savedQuery.isLoading ? (
        <View style={{ padding: spacing.md, gap: spacing.md }}>
          <Skeleton height={280} radius={radius.lg} />
          <Skeleton height={280} radius={radius.lg} />
        </View>
      ) : (savedQuery.data?.length ?? 0) === 0 ? (
        <View style={{ padding: spacing.md }}>
          <EmptyState
            icon={<Bookmark size={28} color={colors.primary} />}
            title="Nothing saved yet"
            message="Tap the heart on any home to keep it here — handy while you shortlist for a viewing with friends."
            action={
              <Button title="Browse homes" onPress={() => router.replace('/(tabs)/discover')} />
            }
          />
        </View>
      ) : (
        <FlatList
          data={savedQuery.data ?? []}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <PropertyCard
              property={item}
              onPress={() => router.push(`/property/${item.id}`)}
              isSaved={savedIds.has(item.id)}
              onToggleSave={() => unsaveMutation.mutate(item.id)}
              isCompared={compareIds.includes(item.id)}
              onToggleCompare={() => toggleCompare(item.id)}
              compareDisabled={compareIds.length >= MAX_COMPARE_ITEMS}
            />
          )}
          contentContainerStyle={{ padding: spacing.md, paddingBottom: compareIds.length ? 170 : 120, gap: spacing.md }}
          showsVerticalScrollIndicator={false}
        />
      )}

      {compareIds.length > 0 && (savedQuery.data?.length ?? 0) > 0 ? (
        <Pressable
          accessibilityLabel={`Compare ${compareIds.length} selected homes`}
          accessibilityRole="button"
          disabled={compareIds.length < 2}
          onPress={() => router.push('/compare')}
          style={({ pressed }) => ({
            position: 'absolute',
            left: spacing.md,
            right: spacing.md,
            bottom: spacing.lg,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: spacing.sm,
            minHeight: 54,
            borderRadius: radius.lg,
            backgroundColor: colors.primary,
            opacity: pressed || compareIds.length < 2 ? 0.6 : 1,
          })}
        >
          <ArrowLeftRight size={19} color={colors.onPrimary} />
          <ZText variant="button" color={colors.onPrimary}>
            {compareIds.length < 2 ? 'Pick one more to compare' : `Compare ${compareIds.length} homes`}
          </ZText>
        </Pressable>
      ) : null}
    </Screen>
  );
}
