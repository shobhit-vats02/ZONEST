import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import {
  ArrowUpDown,
  Check,
  Heart,
  MapPin,
  Search,
  ServerOff,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  useWindowDimensions,
  View,
} from 'react-native';

import { Logo } from '@/components/brand/Logo';
import { PropertyCard } from '@/components/property/PropertyCard';
import { PropertyFiltersSheet } from '@/components/property/PropertyFiltersSheet';
import { Button } from '@/components/ui/Button';
import { Card, Chip } from '@/components/ui/Card';
import { EmptyState, Skeleton } from '@/components/ui/Controls';
import { Screen } from '@/components/ui/Screen';
import { TextField } from '@/components/ui/TextField';
import { ZText } from '@/components/ui/ZText';
import { BACKEND_NOT_CONFIGURED_MESSAGE, isSupabaseConfigured } from '@/constants/config';
import { useAuthStore } from '@/features/auth/authStore';
import { MAX_COMPARE_ITEMS, useCompareStore } from '@/features/properties/compareStore';
import {
  PROPERTY_CATEGORIES,
  PROPERTY_SORT_OPTIONS,
  type PropertySortKey,
} from '@/features/properties/propertyConstants';
import {
  countActiveFilters,
  createDefaultFilters,
  type PropertyFilters,
} from '@/features/properties/propertyFilters';
import type { PropertyWithMedia } from '@/features/properties/propertyTypes';
import {
  useInfiniteProperties,
  useSavedPropertyIds,
} from '@/features/properties/usePropertyQueries';
import { useProfileQuery } from '@/features/profile/useProfileQueries';
import {
  fetchFeaturedProperties,
  fetchRecentlyAddedProperties,
  toggleSavedProperty,
} from '@/services/propertyService';
import { addRecentSearch, getRecentSearches } from '@/services/searchHistory';
import { radius, spacing } from '@/theme/tokens';
import { DEMO_MODE_ENABLED, DEMO_PROPERTIES, mergeDemoProperties } from '@/demo/demoData';
import { useDemoSavedStore } from '@/demo/demoSavedStore';
import { useTheme } from '@/theme/ThemeContext';

const EMPTY_PAGES: never[] = [];
const EMPTY_PROPERTY_PAGE = {
  items: [] as PropertyWithMedia[],
  total: 0,
  hasMore: false,
  page: 0,
};

function SectionHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <View style={{ gap: 2 }}>
      <ZText variant="subheading">{title}</ZText>
      {subtitle ? (
        <ZText variant="caption" muted>
          {subtitle}
        </ZText>
      ) : null}
    </View>
  );
}

export function DiscoverHome() {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const discoveryColumns = width >= 1100 ? 3 : width >= 700 ? 2 : 1;
  const router = useRouter();
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const userId = user?.id ?? null;

  const [filters, setFilters] = useState<PropertyFilters>(createDefaultFilters);
  const [searchDraft, setSearchDraft] = useState('');
  const [sort, setSort] = useState<PropertySortKey>('recommended');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [sortOpen, setSortOpen] = useState(false);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [searchFocused, setSearchFocused] = useState(false);

  const compareIds = useCompareStore((state) => state.ids);
  const toggleCompare = useCompareStore((state) => state.toggle);
  const clearCompare = useCompareStore((state) => state.clear);

  const profileQuery = useProfileQuery(userId);
  const savedIdsQuery = useSavedPropertyIds(userId);
  const demoSavedIds = useDemoSavedStore((state) => state.ids);
  const toggleDemoSaved = useDemoSavedStore((state) => state.toggle);
  const savedIds = useMemo(
    () => new Set([...(savedIdsQuery.data ?? []), ...demoSavedIds]),
    [savedIdsQuery.data, demoSavedIds],
  );

  const propertiesQuery = useInfiniteProperties(filters, sort);
  const pages = useMemo(
    () => propertiesQuery.data?.pages ?? EMPTY_PAGES,
    [propertiesQuery.data],
  );
  const activeFilterCount = countActiveFilters(filters);
  const isHomeBrowse = !filters.query.trim() && activeFilterCount === 0;
  const items = useMemo(() => {
    const loaded = pages.flatMap((page) => page.items);
    if (loaded.length > 0 || !DEMO_MODE_ENABLED) return loaded;
    return mergeDemoProperties(EMPTY_PROPERTY_PAGE, filters, sort).items;
  }, [pages, filters, sort]);
  const total = pages[0]?.total ?? items.length;

  const featuredQuery = useQuery({
    queryKey: ['featured-properties'],
    queryFn: () => fetchFeaturedProperties(6),
    enabled: isSupabaseConfigured && isHomeBrowse,
  });
  const recentQuery = useQuery({
    queryKey: ['recent-properties'],
    queryFn: () => fetchRecentlyAddedProperties(6),
    enabled: isSupabaseConfigured && isHomeBrowse,
  });

  useEffect(() => {
    getRecentSearches().then(setRecentSearches).catch(() => undefined);
  }, []);

  // Debounce the search box into the server query.
  useEffect(() => {
    const timer = setTimeout(() => {
      setFilters((prev) => (prev.query === searchDraft ? prev : { ...prev, query: searchDraft }));
    }, 350);
    return () => clearTimeout(timer);
  }, [searchDraft]);

  const saveMutation = useMutation({
    mutationFn: (propertyId: string) =>
      toggleSavedProperty(userId as string, propertyId, savedIds.has(propertyId)),
    onMutate: async (propertyId) => {
      await queryClient.cancelQueries({ queryKey: ['saved-property-ids', userId] });
      const previous = queryClient.getQueryData<string[]>(['saved-property-ids', userId]) ?? [];
      const next = previous.includes(propertyId)
        ? previous.filter((id) => id !== propertyId)
        : [propertyId, ...previous];
      queryClient.setQueryData(['saved-property-ids', userId], next);
      return { previous };
    },
    onError: (_error, _propertyId, context) => {
      if (context?.previous) {
        queryClient.setQueryData(['saved-property-ids', userId], context.previous);
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ['saved-property-ids', userId] });
      void queryClient.invalidateQueries({ queryKey: ['saved-properties', userId] });
    },
  });

  const handleToggleSave = (propertyId: string) => {
    if (propertyId.startsWith('demo-property-')) {
      toggleDemoSaved(propertyId);
      return;
    }
    if (!userId) {
      router.push('/(auth)/login');
      return;
    }
    saveMutation.mutate(propertyId);
  };

  const handleToggleCompare = (propertyId: string) => {
    toggleCompare(propertyId);
  };

  const submitSearch = () => {
    const term = searchDraft.trim();
    if (!term) return;
    setFilters((prev) => ({ ...prev, query: term }));
    addRecentSearch(term).then(setRecentSearches).catch(() => undefined);
  };

  const applyQuickCity = (city: string) => {
    setFilters((prev) => ({ ...prev, city, locality: '' }));
  };

  const applyQuickLocality = (locality: string) => {
    setFilters((prev) => ({ ...prev, locality, city: '' }));
  };

  const clearAllDiscovery = () => {
    setSearchDraft('');
    setFilters(createDefaultFilters());
  };

  const compareCovers = useMemo(() => {
    const map = new Map<string, PropertyWithMedia>();
    for (const item of [...items, ...(featuredQuery.data ?? []), ...(recentQuery.data ?? [])]) {
      map.set(item.id, item);
    }
    return map;
  }, [items, featuredQuery.data, recentQuery.data]);

  const sortLabel =
    PROPERTY_SORT_OPTIONS.find((option) => option.key === sort)?.label ?? 'Recommended';

  const renderListCard = ({ item }: { item: PropertyWithMedia }) => (
    <View style={{ flex: 1 }}>
    <PropertyCard
      property={item}
      variant={discoveryColumns > 1 ? 'grid' : 'list'}
      onPress={() => router.push(`/property/${item.id}`)}
      isSaved={savedIds.has(item.id)}
      onToggleSave={() => handleToggleSave(item.id)}
      isCompared={compareIds.includes(item.id)}
      onToggleCompare={() => handleToggleCompare(item.id)}
      compareDisabled={compareIds.length >= MAX_COMPARE_ITEMS}
    />
    </View>
  );

  const renderRailCard = ({ item }: { item: PropertyWithMedia }) => (
    <View style={{ width: 248 }}>
      <PropertyCard
        property={item}
        variant="grid"
        onPress={() => router.push(`/property/${item.id}`)}
        isSaved={savedIds.has(item.id)}
        onToggleSave={() => handleToggleSave(item.id)}
        isCompared={compareIds.includes(item.id)}
        onToggleCompare={() => handleToggleCompare(item.id)}
        compareDisabled={compareIds.length >= MAX_COMPARE_ITEMS}
      />
    </View>
  );

  const header = (
    <View style={{ gap: spacing.md }}>
      {/* Brand header */}
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' }}>
        <View style={{ flex: 1, gap: spacing.xs }}>
          <Logo markSize={34} />
          <ZText variant="caption" muted>
            Find your home. Find your people.
          </ZText>
        </View>
        <Pressable
          accessibilityLabel={`Saved homes, ${savedIds.size} saved`}
          accessibilityRole="button"
          onPress={() => router.push('/saved')}
          style={{
            width: 48,
            height: 48,
            borderRadius: radius.pill,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: colors.surfaceElevated,
            borderWidth: 1,
            borderColor: colors.border,
          }}
        >
          <Heart size={22} color={colors.text} />
          {savedIds.size > 0 ? (
            <View
              style={{
                position: 'absolute',
                top: -4,
                right: -4,
                minWidth: 20,
                height: 20,
                paddingHorizontal: 5,
                borderRadius: radius.pill,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: colors.error,
              }}
            >
              <ZText variant="caption" color={colors.onPrimary} style={{ fontSize: 11, lineHeight: 14 }}>
                {savedIds.size > 9 ? '9+' : savedIds.size}
              </ZText>
            </View>
          ) : null}
        </Pressable>
      </View>

      <TextField
        label="Search homes"
        placeholder="Search locality, city or PIN code"
        value={searchDraft}
        onChangeText={setSearchDraft}
        onFocus={() => setSearchFocused(true)}
        onBlur={() => setSearchFocused(false)}
        onSubmitEditing={submitSearch}
        returnKeyType="search"
        leadingIcon={<Search size={20} color={colors.textMuted} />}
        trailing={
          searchDraft ? (
            <Pressable
              accessibilityLabel="Clear search"
              accessibilityRole="button"
              hitSlop={8}
              onPress={() => {
                setSearchDraft('');
                setFilters((prev) => ({ ...prev, query: '' }));
              }}
              style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center' }}
            >
              <X size={18} color={colors.textMuted} />
            </Pressable>
          ) : undefined
        }
        accessibilityLabel="Search homes by locality, city or PIN code"
      />

      {!searchDraft && (searchFocused || isHomeBrowse) && recentSearches.length > 0 ? (
        <View style={{ gap: spacing.xs }}>
          <ZText variant="label" muted>
            RECENT SEARCHES
          </ZText>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
            {recentSearches.map((term) => (
              <Chip
                key={term}
                label={term}
                selected={false}
                onPress={() => {
                  setSearchDraft(term);
                  setFilters((prev) => ({ ...prev, query: term }));
                }}
              />
            ))}
          </View>
        </View>
      ) : null}

      {propertiesQuery.isError && items.length > 0 ? (
        <Card>
          <View style={{ gap: spacing.xs }}>
            <ZText variant="bodyMedium" color={colors.warning}>Live listings could not be loaded</ZText>
            <ZText variant="caption" muted>
              Read-only sample homes remain available. Try again to refresh real listings.
            </ZText>
            <Button title="Retry live listings" variant="secondary" onPress={() => void propertiesQuery.refetch()} />
          </View>
        </Card>
      ) : null}

      {/* Quick places */}
      <View>
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: spacing.xs, paddingRight: spacing.md }}
          data={[
            ...(profileQuery.data?.city
              ? [{ key: `profile-${profileQuery.data.city}`, label: profileQuery.data.city, action: () => applyQuickCity(profileQuery.data?.city as string) }]
              : []),
            { key: 'vadodara', label: 'Vadodara', action: () => applyQuickCity('Vadodara') },
            {
              key: 'parul',
              label: 'Near Parul University',
              action: () => applyQuickLocality('Parul University'),
            },
          ]}
          keyExtractor={(item) => item.key}
          renderItem={({ item }) => (
            <Chip
              label={item.label}
              selected={Boolean(
                (item.key === 'vadodara' && filters.city.toLowerCase() === 'vadodara') ||
                  (item.key === 'parul' && filters.locality.toLowerCase().includes('parul')) ||
                  (profileQuery.data?.city &&
                    item.label.toLowerCase() === filters.city.toLowerCase()),
              )}
              onPress={item.action}
            />
          )}
        />
      </View>

      {/* Category rail */}
      <View>
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: spacing.xs, paddingRight: spacing.md }}
          data={PROPERTY_CATEGORIES}
          keyExtractor={(item) => item.key}
          renderItem={({ item }) => (
            <Chip
              label={item.label}
              selected={filters.categories.includes(item.key)}
              onPress={() =>
                setFilters((prev) => ({
                  ...prev,
                  categories: prev.categories.includes(item.key)
                    ? prev.categories.filter((value) => value !== item.key)
                    : [item.key],
                }))
              }
            />
          )}
        />
      </View>

      {isHomeBrowse && isSupabaseConfigured ? (
        <>
          <SectionHeader title="Featured homes" subtitle="Complete listings with photos, costs and availability" />
          {featuredQuery.isLoading ? (
            <View style={{ flexDirection: 'row', gap: spacing.md }}>
              <Skeleton width={248} height={230} radius={radius.lg} />
              <Skeleton width={248} height={230} radius={radius.lg} />
            </View>
          ) : (featuredQuery.data?.length ?? 0) > 0 || DEMO_MODE_ENABLED ? (
            <FlatList
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: spacing.md, paddingRight: spacing.md }}
              data={[
                ...(DEMO_MODE_ENABLED ? DEMO_PROPERTIES.slice(0, 6) : []),
                ...(featuredQuery.data ?? []).filter((item) => !item.id.startsWith('demo-property-')),
              ]}
              keyExtractor={(item) => `featured-${item.id}`}
              renderItem={renderRailCard}
            />
          ) : null}

          <SectionHeader title="Recently added" />
          {recentQuery.isLoading ? (
            <View style={{ flexDirection: 'row', gap: spacing.md }}>
              <Skeleton width={248} height={230} radius={radius.lg} />
              <Skeleton width={248} height={230} radius={radius.lg} />
            </View>
          ) : (recentQuery.data?.length ?? 0) > 0 || DEMO_MODE_ENABLED ? (
            <FlatList
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: spacing.md, paddingRight: spacing.md }}
              data={[
                ...(DEMO_MODE_ENABLED ? DEMO_PROPERTIES.slice(6, 12) : []),
                ...(recentQuery.data ?? []).filter((item) => !item.id.startsWith('demo-property-')),
              ]}
              keyExtractor={(item) => `recent-${item.id}`}
              renderItem={renderRailCard}
            />
          ) : null}
        </>
      ) : null}

      {/* Results toolbar */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm }}>
        <View style={{ flex: 1 }}>
          <SectionHeader
            title={isHomeBrowse ? 'Browse all homes' : 'Results'}
            subtitle={
              isSupabaseConfigured
                ? propertiesQuery.isLoading && items.length === 0
                  ? 'Searching…'
                  : `${total} ${total === 1 ? 'home' : 'homes'} found`
                : undefined
            }
          />
        </View>
        <Pressable
          accessibilityLabel={`Sort by ${sortLabel}`}
          accessibilityRole="button"
          onPress={() => setSortOpen(true)}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
            minHeight: 48,
            paddingHorizontal: spacing.sm,
            borderRadius: radius.pill,
            backgroundColor: colors.surfaceElevated,
            borderWidth: 1,
            borderColor: colors.border,
          }}
        >
          <ArrowUpDown size={16} color={colors.primary} />
          <ZText variant="caption" style={{ fontSize: 12, lineHeight: 16 }}>
            {sortLabel}
          </ZText>
        </Pressable>
        <Pressable
          accessibilityLabel={`Filters, ${activeFilterCount} active`}
          accessibilityRole="button"
          onPress={() => setFiltersOpen(true)}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
            minHeight: 48,
            paddingHorizontal: spacing.sm,
            borderRadius: radius.pill,
            backgroundColor: activeFilterCount > 0 ? colors.primary : colors.surfaceElevated,
            borderWidth: 1,
            borderColor: activeFilterCount > 0 ? colors.primary : colors.border,
          }}
        >
          <SlidersHorizontal size={16} color={activeFilterCount > 0 ? colors.onPrimary : colors.primary} />
          <ZText
            variant="caption"
            style={{ fontSize: 12, lineHeight: 16 }}
            color={activeFilterCount > 0 ? colors.onPrimary : colors.text}
          >
            {activeFilterCount > 0 ? `Filters · ${activeFilterCount}` : 'Filters'}
          </ZText>
        </Pressable>
      </View>

      {!isHomeBrowse ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          <MapPin size={15} color={colors.textFaint} />
          <ZText variant="caption" muted style={{ flex: 1 }} numberOfLines={1}>
            {[
              filters.query ? `“${filters.query}”` : null,
              filters.city || null,
              filters.locality || null,
              filters.categories.length ? `${filters.categories.length} type(s)` : null,
            ]
              .filter(Boolean)
              .join(' · ') || 'Filtered results'}
          </ZText>
          <Pressable
            accessibilityLabel="Clear search and filters"
            accessibilityRole="button"
            hitSlop={8}
            onPress={clearAllDiscovery}
          >
            <ZText variant="caption" color={colors.primary}>
              Clear all
            </ZText>
          </Pressable>
        </View>
      ) : null}
    </View>
  );

  const emptyState = !isSupabaseConfigured && !DEMO_MODE_ENABLED ? (
    <EmptyState
      icon={<ServerOff size={28} color={colors.warning} />}
      title="Homes backend not connected yet"
      message={BACKEND_NOT_CONFIGURED_MESSAGE}
      action={
        <Button title="Open setup guide" variant="secondary" onPress={() => router.push('/settings')} />
      }
    />
  ) : propertiesQuery.isError ? (
    <EmptyState
      icon={<Sparkles size={28} color={colors.error} />}
      title="Couldn’t load homes"
      message="Something went wrong while loading listings. Check your connection and try again."
      action={
        <Button title="Try again" onPress={() => void propertiesQuery.refetch()} accessibilityLabel="Retry loading homes" />
      }
    />
  ) : items.length === 0 ? (
    <EmptyState
      icon={<Search size={28} color={colors.textFaint} />}
      title="No homes match"
      message="Try a wider budget, a different area, or clear some filters. New broker-free listings are added by owners every day once ZONEST launches in your area."
      action={<Button title="Clear search & filters" variant="secondary" onPress={clearAllDiscovery} />}
    />
  ) : undefined;

  return (
    <Screen scrollable={false} edges={['top', 'left', 'right']} extraBottomPadding={0}>
      <View style={{ flex: 1, paddingHorizontal: spacing.md }}>
        <FlatList
          key={`property-feed-${discoveryColumns}`}
          data={items}
          keyExtractor={(item) => item.id}
          renderItem={renderListCard}
          numColumns={discoveryColumns}
          columnWrapperStyle={discoveryColumns > 1 ? { gap: spacing.md } : undefined}
          ListHeaderComponent={header}
          contentContainerStyle={{
            paddingTop: spacing.md,
            paddingBottom: compareIds.length > 0 ? 170 : 120,
            gap: spacing.md,
          }}
          ItemSeparatorComponent={() => <View style={{ height: spacing.md }} />}
          ListEmptyComponent={
            propertiesQuery.isLoading && (isSupabaseConfigured || DEMO_MODE_ENABLED) ? (
              <View style={{ gap: spacing.md, paddingTop: spacing.xs }}>
                <Skeleton height={300} radius={radius.lg} />
                <Skeleton height={300} radius={radius.lg} />
              </View>
            ) : (
              emptyState
            )
          }
          onEndReached={() => {
            if (propertiesQuery.hasNextPage && !propertiesQuery.isFetchingNextPage) {
              void propertiesQuery.fetchNextPage();
            }
          }}
          onEndReachedThreshold={0.6}
          ListFooterComponent={
            propertiesQuery.isFetchingNextPage ? (
              <View style={{ paddingVertical: spacing.md, gap: spacing.md }}>
                <Skeleton height={300} radius={radius.lg} />
              </View>
            ) : undefined
          }
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        />
      </View>

      {/* Compare tray */}
      {compareIds.length > 0 ? (
        <View
          style={{
            position: 'absolute',
            left: spacing.md,
            right: spacing.md,
            bottom: 108,
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.sm,
            padding: spacing.sm,
            borderRadius: radius.lg,
            backgroundColor: colors.surfaceElevated,
            borderWidth: 1,
            borderColor: colors.borderStrong,
            shadowColor: colors.shadow,
            shadowOpacity: 0.25,
            shadowRadius: 16,
            shadowOffset: { width: 0, height: 6 },
            elevation: 8,
          }}
        >
          <View style={{ flexDirection: 'row', gap: spacing.xs }}>
            {compareIds.map((id) => {
              const property = compareCovers.get(id);
              return (
                <Pressable
                  key={id}
                  accessibilityLabel={`Remove ${property?.title ?? 'home'} from comparison`}
                  accessibilityRole="button"
                  onPress={() => toggleCompare(id)}
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: radius.md,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: colors.surfacePressed,
                    borderWidth: 1,
                    borderColor: colors.border,
                  }}
                >
                  <ZText variant="caption" color={colors.primary}>
                    {property?.title?.slice(0, 1) ?? '?'}
                  </ZText>
                </Pressable>
              );
            })}
          </View>
          <View style={{ flex: 1 }}>
            <ZText variant="caption" muted numberOfLines={1}>
              {compareIds.length < 2
                ? `Pick ${2 - compareIds.length} more to compare`
                : `${compareIds.length} homes selected`}
            </ZText>
          </View>
          <Pressable
            accessibilityLabel="Clear comparison selection"
            accessibilityRole="button"
            hitSlop={8}
            onPress={clearCompare}
          >
            <ZText variant="caption" muted>
              Clear
            </ZText>
          </Pressable>
          <Button
            title="Compare"
            onPress={() => router.push('/compare')}
            disabled={compareIds.length < 2}
            accessibilityLabel="Compare selected homes side by side"
          />
        </View>
      ) : null}

      <PropertyFiltersSheet
        visible={filtersOpen}
        initial={filters}
        onClose={() => setFiltersOpen(false)}
        onApply={(next) => setFilters(normalizeDiscoveryFilters(next))}
      />

      {/* Sort sheet */}
      <Modal visible={sortOpen} transparent animationType="fade" onRequestClose={() => setSortOpen(false)}>
        <Pressable
          accessibilityLabel="Close sort options"
          style={{ flex: 1, backgroundColor: '#00000099', justifyContent: 'flex-end' }}
          onPress={() => setSortOpen(false)}
        >
          <Pressable
            accessibilityRole="button"
            onPress={(event) => event.stopPropagation()}
            style={{
              backgroundColor: colors.surface,
              borderTopLeftRadius: radius.xl,
              borderTopRightRadius: radius.xl,
              padding: spacing.md,
              paddingBottom: spacing.xl,
              gap: spacing.xs,
            }}
          >
            <ZText variant="subheading">Sort homes</ZText>
            {PROPERTY_SORT_OPTIONS.map((option) => {
              const selected = option.key === sort;
              return (
                <Pressable
                  key={option.key}
                  accessibilityLabel={`Sort by ${option.label}`}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => {
                    setSort(option.key);
                    setSortOpen(false);
                  }}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    minHeight: 52,
                    paddingHorizontal: spacing.sm,
                    borderRadius: radius.md,
                    backgroundColor: selected ? colors.surfaceElevated : 'transparent',
                  }}
                >
                  <ZText variant={selected ? 'bodyMedium' : 'body'} color={selected ? colors.primary : colors.text}>
                    {option.label}
                  </ZText>
                  {selected ? <Check size={18} color={colors.primary} /> : null}
                </Pressable>
              );
            })}
          </Pressable>
        </Pressable>
      </Modal>
    </Screen>
  );
}

function normalizeDiscoveryFilters(filters: PropertyFilters): PropertyFilters {
  // Keep the live search text authoritative while the sheet edits the rest.
  return filters;
}
