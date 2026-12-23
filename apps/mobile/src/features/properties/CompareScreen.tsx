import { useQueries } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { ArrowLeftRight, Building2, X } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { EnquirySheet, VisitSchedulerSheet } from '@/components/property/EngagementSheets';
import { Button } from '@/components/ui/Button';
import { EmptyState, Skeleton } from '@/components/ui/Controls';
import { Screen, ScreenHeader } from '@/components/ui/Screen';
import { ZText } from '@/components/ui/ZText';
import { isSupabaseConfigured } from '@/constants/config';
import { useAuthStore } from '@/features/auth/authStore';
import { useCompareStore } from '@/features/properties/compareStore';
import { buildComparisonRows } from '@/features/properties/comparison';
import type { PropertyWithMedia } from '@/features/properties/propertyTypes';
import { fetchPropertyById } from '@/services/propertyService';
import { radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeContext';

const COLUMN_WIDTH = 168;

export function CompareScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const userId = user?.id ?? null;

  const ids = useCompareStore((state) => state.ids);
  const remove = useCompareStore((state) => state.remove);
  const clear = useCompareStore((state) => state.clear);

  const [enquireFor, setEnquireFor] = useState<PropertyWithMedia | null>(null);
  const [visitFor, setVisitFor] = useState<PropertyWithMedia | null>(null);

  const queries = useQueries({
    queries: ids.map((id) => ({
      queryKey: ['property', id],
      queryFn: () => fetchPropertyById(id),
      enabled: isSupabaseConfigured,
    })),
  });

  const properties = useMemo(
    () =>
      queries
        .map((query) => query.data)
        .filter((property): property is PropertyWithMedia => Boolean(property)),
    [queries],
  );
  const rows = useMemo(() => buildComparisonRows(properties), [properties]);
  const loading = queries.some((query) => query.isLoading);

  const back = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/discover'));
  const requireSignIn = () => router.push('/(auth)/login');

  return (
    <Screen scrollable={false} edges={['top', 'left', 'right']}>
      <View style={{ paddingHorizontal: spacing.md }}>
        <ScreenHeader
          title="Compare homes"
          subtitle="Side by side — differing costs and features highlighted"
          onBack={back}
          right={
            ids.length > 0 ? (
              <Pressable accessibilityLabel="Clear comparison" accessibilityRole="button" hitSlop={8} onPress={clear}>
                <ZText variant="caption" color={colors.primary}>
                  Clear all
                </ZText>
              </Pressable>
            ) : undefined
          }
        />
      </View>

      {ids.length < 2 ? (
        <View style={{ padding: spacing.md }}>
          <EmptyState
            icon={<ArrowLeftRight size={28} color={colors.primary} />}
            title={ids.length === 0 ? 'Nothing to compare yet' : 'One more home needed'}
            message="Tap “Compare” on up to three homes while browsing — ZONEST lays their real rent, charges, deposit and features side by side without declaring a winner."
            action={<Button title="Browse homes" onPress={() => router.replace('/(tabs)/discover')} />}
          />
        </View>
      ) : loading ? (
        <View style={{ padding: spacing.md, gap: spacing.md }}>
          <Skeleton height={150} radius={radius.lg} />
          <Skeleton height={44} radius={radius.md} />
          <Skeleton height={44} radius={radius.md} />
          <Skeleton height={44} radius={radius.md} />
        </View>
      ) : properties.length === 0 ? (
        <View style={{ padding: spacing.md }}>
          <EmptyState
            icon={<Building2 size={28} color={colors.error} />}
            title="These homes are no longer available"
            message="One or more listings were paused or removed. Clear the comparison and pick fresh homes."
            action={<Button title="Clear comparison" variant="secondary" onPress={clear} />}
          />
        </View>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ padding: spacing.md }}>
          <View style={{ gap: spacing.xs }}>
            {/* Column headers */}
            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              <View style={{ width: 104 }} />
              {properties.map((property) => (
                <View
                  key={property.id}
                  style={{
                    width: COLUMN_WIDTH,
                    gap: spacing.xs,
                    padding: spacing.sm,
                    borderRadius: radius.md,
                    backgroundColor: colors.surface,
                    borderWidth: 1,
                    borderColor: colors.border,
                  }}
                >
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <ZText variant="bodyMedium" numberOfLines={2} style={{ flex: 1 }}>
                      {property.title}
                    </ZText>
                    <Pressable
                      accessibilityLabel={`Remove ${property.title} from comparison`}
                      accessibilityRole="button"
                      hitSlop={6}
                      onPress={() => remove(property.id)}
                    >
                      <X size={16} color={colors.textMuted} />
                    </Pressable>
                  </View>
                  <ZText variant="caption" muted numberOfLines={1}>
                    {[property.locality, property.city].filter(Boolean).join(', ')}
                  </ZText>
                  <Button
                    title="View"
                    variant="secondary"
                    onPress={() => router.push(`/property/${property.id}`)}
                    accessibilityLabel={`View ${property.title}`}
                  />
                  <Button
                    title="Enquire"
                    onPress={() => setEnquireFor(property)}
                    accessibilityLabel={`Enquire about ${property.title}`}
                  />
                  <Button
                    title="Visit"
                    variant="ghost"
                    onPress={() => setVisitFor(property)}
                    accessibilityLabel={`Schedule a visit to ${property.title}`}
                  />
                </View>
              ))}
            </View>

            {/* Comparison rows */}
            {rows.map((row) => (
              <View key={row.key} style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'stretch' }}>
                <View
                  style={{
                    width: 104,
                    justifyContent: 'center',
                    paddingVertical: spacing.sm,
                    borderBottomWidth: 1,
                    borderBottomColor: colors.border,
                  }}
                >
                  <ZText variant="caption" muted>
                    {row.label}
                  </ZText>
                </View>
                {row.values.map((value, index) => (
                  <View
                    key={`${row.key}-${properties[index]?.id ?? index}`}
                    style={{
                      width: COLUMN_WIDTH,
                      justifyContent: 'center',
                      paddingVertical: spacing.sm,
                      paddingHorizontal: spacing.sm,
                      borderBottomWidth: 1,
                      borderBottomColor: colors.border,
                      borderRadius: row.differs ? radius.sm : 0,
                      backgroundColor: row.differs ? colors.surfaceElevated : 'transparent',
                    }}
                  >
                    <ZText
                      variant="bodyMedium"
                      color={row.differs ? colors.primary : colors.text}
                      numberOfLines={3}
                    >
                      {value}
                    </ZText>
                  </View>
                ))}
              </View>
            ))}

            <ZText variant="caption" faint style={{ paddingTop: spacing.sm, maxWidth: 560 }}>
              Costs use each owner’s declared figures. “Known monthly total” = rent + maintenance + electricity + water +
              internet + other recurring charges the owner listed — ask about anything marked not stated.
            </ZText>
          </View>
        </ScrollView>
      )}

      {enquireFor ? (
        <EnquirySheet
          visible={Boolean(enquireFor)}
          property={enquireFor}
          userId={userId}
          onClose={() => setEnquireFor(null)}
          onRequireSignIn={requireSignIn}
        />
      ) : null}
      {visitFor ? (
        <VisitSchedulerSheet
          visible={Boolean(visitFor)}
          property={visitFor}
          userId={userId}
          slots={[]}
          onClose={() => setVisitFor(null)}
          onRequireSignIn={requireSignIn}
        />
      ) : null}
    </Screen>
  );
}
