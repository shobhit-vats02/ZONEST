import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Image as ExpoImage } from 'expo-image';
import { Building2, Inbox, ServerOff } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { SegmentedControl, EmptyState } from '@/components/ui/Controls';
import { Screen, ScreenHeader } from '@/components/ui/Screen';
import { ZText } from '@/components/ui/ZText';
import { BACKEND_NOT_CONFIGURED_MESSAGE, isSupabaseConfigured } from '@/constants/config';
import { useAuthStore } from '@/features/auth/authStore';
import {
  ENQUIRY_STATUS_LABELS,
  OWNER_ENQUIRY_TRANSITIONS,
} from '@/features/properties/propertyConstants';
import { formatMonthlyCost } from '@/features/properties/costBreakdown';
import type { EnquiryStatus } from '@/features/properties/propertyTypes';
import {
  useMyEnquiries,
  useOwnerEnquiries,
} from '@/features/properties/usePropertyQueries';
import { readableServiceError, updateEnquiryStatus } from '@/services/engagementService';
import { radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeContext';

type Tab = 'mine' | 'received';

function enquiryWhen(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function EnquiriesScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const userId = user?.id ?? null;

  const [tab, setTab] = useState<Tab>('mine');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const myQuery = useMyEnquiries(userId);
  const receivedQuery = useOwnerEnquiries(userId);

  const rows = tab === 'mine' ? (myQuery.data ?? []) : (receivedQuery.data ?? []);
  const loading = tab === 'mine' ? myQuery.isLoading : receivedQuery.isLoading;

  const statusMutation = useMutation({
    mutationFn: (args: { id: string; status: EnquiryStatus }) => updateEnquiryStatus(args.id, args.status),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['my-enquiries', userId] });
      void queryClient.invalidateQueries({ queryKey: ['owner-enquiries', userId] });
    },
  });

  const back = () => (router.canGoBack() ? router.back() : router.replace('/my-listings'));

  const newCount = useMemo(
    () => (receivedQuery.data ?? []).filter((row) => row.status === 'new').length,
    [receivedQuery.data],
  );

  if (!isSupabaseConfigured) {
    return (
      <Screen>
        <View style={{ paddingHorizontal: spacing.md }}>
          <ScreenHeader title="Enquiries" onBack={back} />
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
          <ScreenHeader title="Enquiries" onBack={back} />
        </View>
        <View style={{ padding: spacing.md }}>
          <EmptyState
            icon={<Inbox size={28} color={colors.primary} />}
            title="Sign in to see enquiries"
            message="Enquiries you send — and enquiries on your own listings — live on your ZONEST account."
            action={<Button title="Sign in" onPress={() => router.push('/(auth)/login')} />}
          />
        </View>
      </Screen>
    );
  }

  return (
    <Screen scrollable={false} edges={['top', 'left', 'right']}>
      <View style={{ paddingHorizontal: spacing.md }}>
        <ScreenHeader title="Enquiries" subtitle="Messages about homes, without exposing your number" onBack={back} />
        <SegmentedControl<Tab>
          options={[
            { label: 'I enquired', value: 'mine' },
            { label: newCount > 0 ? `Received · ${newCount} new` : 'Received', value: 'received' },
          ]}
          value={tab}
          onChange={setTab}
          accessibilityLabel="Enquiries: sent by me or received on my listings"
        />
      </View>

      <FlatList
        data={rows}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: spacing.md, paddingBottom: spacing.xl, gap: spacing.md }}
        ListEmptyComponent={
          loading ? undefined : (
            <EmptyState
              icon={<Inbox size={28} color={colors.primary} />}
              title={tab === 'mine' ? 'No enquiries sent yet' : 'No enquiries received yet'}
              message={
                tab === 'mine'
                  ? 'Find a home you like and tap Enquire — your message goes straight to the owner here.'
                  : 'When tenants enquire about your listings, they’ll appear here for you to respond to.'
              }
              action={
                tab === 'mine' ? (
                  <Button title="Browse homes" onPress={() => router.replace('/(tabs)/discover')} />
                ) : undefined
              }
            />
          )
        }
        renderItem={({ item }) => {
          const expanded = expandedId === item.id;
          const isNew = item.status === 'new';
          const ownerActions =
            tab === 'received' ? (OWNER_ENQUIRY_TRANSITIONS[item.status] ?? []) : [];
          return (
            <Card>
              <View style={{ gap: spacing.sm }}>
                <Pressable
                  accessibilityLabel={`${item.property_title}, enquiry ${ENQUIRY_STATUS_LABELS[item.status] ?? item.status}`}
                  accessibilityRole="button"
                  accessibilityState={{ expanded }}
                  onPress={() => setExpandedId(expanded ? null : item.id)}
                  style={{ flexDirection: 'row', gap: spacing.md, alignItems: 'center' }}
                >
                  {item.cover_image_url ? (
                    <ExpoImage
                      source={{ uri: item.cover_image_url }}
                      style={{ width: 56, height: 56, borderRadius: radius.md }}
                      contentFit="cover"
                      accessibilityLabel={`Photo for ${item.property_title}`}
                    />
                  ) : (
                    <View
                      style={{
                        width: 56,
                        height: 56,
                        borderRadius: radius.md,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: colors.surfaceElevated,
                      }}
                    >
                      <Building2 size={22} color={colors.textFaint} />
                    </View>
                  )}
                  <View style={{ flex: 1, gap: 2 }}>
                    <ZText variant="bodyMedium" numberOfLines={1}>
                      {item.property_title}
                    </ZText>
                    <ZText variant="caption" muted numberOfLines={1}>
                      {`${[item.property_locality, item.property_city].filter(Boolean).join(', ')} · ${formatMonthlyCost(item.monthly_known_total)}`}
                    </ZText>
                    <ZText variant="caption" faint>
                      {enquiryWhen(item.created_at)}
                    </ZText>
                  </View>
                  <View
                    style={{
                      paddingHorizontal: spacing.sm,
                      paddingVertical: 4,
                      borderRadius: radius.pill,
                      backgroundColor: isNew ? colors.primary : colors.surfaceElevated,
                      borderWidth: 1,
                      borderColor: isNew ? colors.primary : colors.border,
                    }}
                  >
                    <ZText
                      variant="caption"
                      color={isNew ? colors.onPrimary : colors.text}
                      style={{ fontSize: 11, lineHeight: 14 }}
                    >
                      {ENQUIRY_STATUS_LABELS[item.status] ?? item.status}
                    </ZText>
                  </View>
                </Pressable>

                {expanded ? (
                  <View style={{ gap: spacing.sm }}>
                    <View
                      style={{
                        padding: spacing.sm,
                        borderRadius: radius.md,
                        backgroundColor: colors.surfaceElevated,
                        borderWidth: 1,
                        borderColor: colors.border,
                      }}
                    >
                      <ZText variant="body">{item.message}</ZText>
                    </View>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                      <Button
                        title="View home"
                        variant="secondary"
                        onPress={() => router.push(`/property/${item.property_id}`)}
                        accessibilityLabel={`View ${item.property_title}`}
                      />
                      {ownerActions.map((next) => (
                        <Button
                          key={next}
                          title={`Mark ${ENQUIRY_STATUS_LABELS[next] ?? next}`}
                          variant={next === 'closed' ? 'ghost' : 'secondary'}
                          loading={statusMutation.isPending}
                          onPress={() => statusMutation.mutate({ id: item.id, status: next as EnquiryStatus })}
                          accessibilityLabel={`Mark enquiry as ${ENQUIRY_STATUS_LABELS[next] ?? next}`}
                        />
                      ))}
                    </View>
                    {tab === 'mine' ? (
                      <ZText variant="caption" muted>
                        {item.status === 'closed'
                          ? 'This enquiry is closed. You can enquire again from the listing if it’s still available.'
                          : 'Follow up from the listing page any time — the owner sees one open enquiry thread per home.'}
                      </ZText>
                    ) : (
                      <ZText variant="caption" muted>
                        Responding inside ZONEST keeps your email and phone private. Share contact details only when you’re ready to arrange a viewing.
                      </ZText>
                    )}
                  </View>
                ) : (
                  <ZText variant="caption" muted numberOfLines={2}>
                    {item.message}
                  </ZText>
                )}
              </View>
            </Card>
          );
        }}
      />
      {statusMutation.isError ? (
        <View style={{ paddingHorizontal: spacing.md, paddingBottom: spacing.md }}>
          <ZText variant="caption" color={colors.error} accessibilityLiveRegion="assertive">
            {readableServiceError(statusMutation.error, 'Couldn’t update this enquiry.')}
          </ZText>
        </View>
      ) : null}
    </Screen>
  );
}
