import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import {
  CalendarCheck,
  Inbox,
  Pencil,
  Plus,
  ServerOff,
  Trash2,
} from 'lucide-react-native';
import { useMemo } from 'react';
import { Alert, FlatList, Pressable, View } from 'react-native';

import { PropertyCard } from '@/components/property/PropertyCard';
import { Button } from '@/components/ui/Button';
import { EmptyState, Skeleton } from '@/components/ui/Controls';
import { Screen, ScreenHeader } from '@/components/ui/Screen';
import { ZText } from '@/components/ui/ZText';
import { BACKEND_NOT_CONFIGURED_MESSAGE, isSupabaseConfigured } from '@/constants/config';
import { useAuthStore } from '@/features/auth/authStore';
import {
  useMyEnquiries,
  useMyVisits,
  useOwnerEnquiries,
  useOwnerVisits,
  useOwnProperties,
} from '@/features/properties/usePropertyQueries';
import { deleteListing, setPropertyStatus } from '@/services/listingService';
import { readableServiceError } from '@/services/engagementService';
import { radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeContext';

export function MyListings() {
  const { colors } = useTheme();
  const router = useRouter();
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const userId = user?.id ?? null;

  const ownQuery = useOwnProperties(userId);
  const ownerEnquiriesQuery = useOwnerEnquiries(userId);
  const ownerVisitsQuery = useOwnerVisits(userId);
  const myEnquiriesQuery = useMyEnquiries(userId);
  const myVisitsQuery = useMyVisits(userId);

  const listings = ownQuery.data ?? [];
  const newEnquiries = useMemo(
    () => (ownerEnquiriesQuery.data ?? []).filter((row) => row.status === 'new').length,
    [ownerEnquiriesQuery.data],
  );
  const pendingVisits = useMemo(
    () => (ownerVisitsQuery.data ?? []).filter((row) => row.status === 'requested').length,
    [ownerVisitsQuery.data],
  );
  const myNewReplies = useMemo(
    () => (myEnquiriesQuery.data ?? []).filter((row) => ['viewed', 'responded', 'interested'].includes(row.status)).length,
    [myEnquiriesQuery.data],
  );
  const myUpcomingVisits = useMemo(
    () =>
      (myVisitsQuery.data ?? []).filter((row) =>
        ['requested', 'confirmed', 'rescheduled'].includes(row.status),
      ).length,
    [myVisitsQuery.data],
  );

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['own-properties', userId] });
    void queryClient.invalidateQueries({ queryKey: ['properties'] });
  };

  const statusMutation = useMutation({
    mutationFn: (args: { id: string; status: 'published' | 'paused' | 'archived' }) =>
      setPropertyStatus(args.id, args.status),
    onSuccess: invalidate,
    onError: (err) =>
      Alert.alert('Couldn’t update listing', readableServiceError(err, 'Please try again.')),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteListing(id),
    onSuccess: invalidate,
    onError: (err) =>
      Alert.alert('Couldn’t delete listing', readableServiceError(err, 'Please try again.')),
  });

  const confirmDelete = (id: string, title: string) => {
    Alert.alert('Delete this listing?', `“${title}” and its photos will be removed permanently.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => deleteMutation.mutate(id),
      },
    ]);
  };

  const back = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/profile'));

  if (!isSupabaseConfigured) {
    return (
      <Screen>
        <View style={{ paddingHorizontal: spacing.md }}>
          <ScreenHeader title="My listings" onBack={back} />
        </View>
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

  if (!userId) {
    return (
      <Screen>
        <View style={{ paddingHorizontal: spacing.md }}>
          <ScreenHeader title="My listings" onBack={back} />
        </View>
        <View style={{ padding: spacing.md }}>
          <EmptyState
            icon={<Pencil size={28} color={colors.primary} />}
            title="Sign in to list a home"
            message="Owners sign in with the same ZONEST account to publish broker-free listings."
            action={<Button title="Sign in" onPress={() => router.push('/(auth)/login')} />}
          />
        </View>
      </Screen>
    );
  }

  return (
    <Screen scrollable={false} edges={['top', 'left', 'right']}>
      <View style={{ paddingHorizontal: spacing.md }}>
        <ScreenHeader
          title="My listings"
          subtitle="Your homes on ZONEST"
          onBack={back}
          right={
            <Pressable
              accessibilityLabel="List a new home"
              accessibilityRole="button"
              onPress={() => router.push('/my-listings/new')}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 4,
                minHeight: 44,
                paddingHorizontal: spacing.sm,
                borderRadius: radius.pill,
                backgroundColor: colors.primary,
              }}
            >
              <Plus size={18} color={colors.onPrimary} />
              <ZText variant="caption" color={colors.onPrimary}>
                List a home
              </ZText>
            </Pressable>
          }
        />
      </View>

      <FlatList
        data={listings}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: spacing.md, paddingBottom: spacing.xl, gap: spacing.md }}
        ListHeaderComponent={
          <View style={{ gap: spacing.md }}>
            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              <Pressable
                accessibilityLabel={`Received enquiries, ${newEnquiries} new`}
                accessibilityRole="button"
                onPress={() => router.push('/enquiries')}
                style={{ flex: 1, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, padding: spacing.md, gap: 4 }}
              >
                <Inbox size={20} color={colors.primary} />
                <ZText variant="subheading">{newEnquiries > 0 ? `${newEnquiries} new` : 'Enquiries'}</ZText>
                <ZText variant="caption" muted>
                  From interested tenants
                </ZText>
              </Pressable>
              <Pressable
                accessibilityLabel={`Visit requests to host, ${pendingVisits} pending`}
                accessibilityRole="button"
                onPress={() => router.push('/visits')}
                style={{ flex: 1, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, padding: spacing.md, gap: 4 }}
              >
                <CalendarCheck size={20} color={colors.primary} />
                <ZText variant="subheading">{pendingVisits > 0 ? `${pendingVisits} pending` : 'Visits'}</ZText>
                <ZText variant="caption" muted>
                  Requests to host
                </ZText>
              </Pressable>
            </View>
            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              <Pressable
                accessibilityLabel={`My sent enquiries, ${myNewReplies} with owner replies`}
                accessibilityRole="button"
                onPress={() => router.push('/enquiries')}
                style={{ flex: 1, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, padding: spacing.md, gap: 4 }}
              >
                <ZText variant="bodyMedium">Homes I enquired about</ZText>
                <ZText variant="caption" muted>
                  {myNewReplies > 0 ? `${myNewReplies} await your reply` : 'Track owner replies'}
                </ZText>
              </Pressable>
              <Pressable
                accessibilityLabel={`My upcoming visits, ${myUpcomingVisits}`}
                accessibilityRole="button"
                onPress={() => router.push('/visits')}
                style={{ flex: 1, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, padding: spacing.md, gap: 4 }}
              >
                <ZText variant="bodyMedium">Visits I booked</ZText>
                <ZText variant="caption" muted>
                  {myUpcomingVisits > 0 ? `${myUpcomingVisits} upcoming` : 'See upcoming viewings'}
                </ZText>
              </Pressable>
            </View>
            <ZText variant="subheading">Your homes</ZText>
          </View>
        }
        ListEmptyComponent={
          ownQuery.isLoading ? (
            <View style={{ gap: spacing.md }}>
              <Skeleton height={280} radius={radius.lg} />
              <Skeleton height={280} radius={radius.lg} />
            </View>
          ) : (
            <EmptyState
              icon={<Pencil size={28} color={colors.primary} />}
              title="No listings yet"
              message="List your first home broker-free. You’ll need a title, city, rent and at least one photo to publish — drafts can be saved along the way."
              action={<Button title="List a home" onPress={() => router.push('/my-listings/new')} />}
            />
          )
        }
        renderItem={({ item }) => (
          <View style={{ gap: spacing.sm }}>
            <PropertyCard property={item} onPress={() => router.push(`/property/${item.id}`)} />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
              <Button
                title="Edit"
                variant="secondary"
                onPress={() => router.push(`/my-listings/${item.id}`)}
                accessibilityLabel={`Edit ${item.title}`}
              />
              <Button
                title="Visiting slots"
                variant="secondary"
                onPress={() => router.push(`/availability?propertyId=${item.id}`)}
                accessibilityLabel={`Manage visiting slots for ${item.title}`}
              />
              {item.status === 'published' ? (
                <Button
                  title="Pause"
                  variant="ghost"
                  onPress={() => statusMutation.mutate({ id: item.id, status: 'paused' })}
                  accessibilityLabel={`Pause ${item.title}`}
                />
              ) : item.status === 'paused' || item.status === 'draft' ? (
                <Button
                  title="Publish"
                  variant="ghost"
                  onPress={() => statusMutation.mutate({ id: item.id, status: 'published' })}
                  accessibilityLabel={`Publish ${item.title}`}
                />
              ) : null}
              <Button
                title="View"
                variant="ghost"
                onPress={() => router.push(`/property/${item.id}`)}
                accessibilityLabel={`View ${item.title} as tenants see it`}
              />
              <Pressable
                accessibilityLabel={`Delete ${item.title}`}
                accessibilityRole="button"
                hitSlop={8}
                onPress={() => confirmDelete(item.id, item.title)}
                style={{ minHeight: 48, justifyContent: 'center', paddingHorizontal: spacing.sm }}
              >
                <Trash2 size={20} color={colors.error} />
              </Pressable>
            </View>
          </View>
        )}
      />
    </Screen>
  );
}
