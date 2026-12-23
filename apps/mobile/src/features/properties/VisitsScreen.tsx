import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Image as ExpoImage } from 'expo-image';
import { Building2, CalendarClock, ServerOff } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { SegmentedControl, EmptyState } from '@/components/ui/Controls';
import { DateTimeField } from '@/components/ui/DateTimeField';
import { Screen, ScreenHeader } from '@/components/ui/Screen';
import { TextField } from '@/components/ui/TextField';
import { ZText } from '@/components/ui/ZText';
import { BACKEND_NOT_CONFIGURED_MESSAGE, isSupabaseConfigured } from '@/constants/config';
import { useAuthStore } from '@/features/auth/authStore';
import { VISIT_STATUS_LABELS } from '@/features/properties/propertyConstants';
import { formatMonthlyCost } from '@/features/properties/costBreakdown';
import type { VisitStatus } from '@/features/properties/propertyTypes';
import { useMyVisits, useOwnerVisits } from '@/features/properties/usePropertyQueries';
import { formatTimeLabel, formatVisitDate, toISODate, toTimeString, validateVisitWindow } from '@/features/properties/visitUtils';
import { readableServiceError, updateVisit } from '@/services/engagementService';
import { radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeContext';

type Tab = 'mine' | 'hosting';

const ACTIVE_TENANT: VisitStatus[] = ['requested', 'confirmed', 'rescheduled'];

export function VisitsScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const userId = user?.id ?? null;

  const [tab, setTab] = useState<Tab>('mine');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [rescheduleFor, setRescheduleFor] = useState<string | null>(null);
  const [rDate, setRDate] = useState<Date | null>(null);
  const [rStart, setRStart] = useState<Date | null>(null);
  const [rEnd, setREnd] = useState<Date | null>(null);
  const [rNote, setRNote] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);

  const myQuery = useMyVisits(userId);
  const hostingQuery = useOwnerVisits(userId);

  const rows = useMemo(() => {
    const source = tab === 'mine' ? (myQuery.data ?? []) : (hostingQuery.data ?? []);
    const today = toISODate(new Date());
    // Upcoming first (active statuses), then everything else newest-last.
    return [...source].sort((a, b) => {
      const aActive = ACTIVE_TENANT.includes(a.status) ? 0 : 1;
      const bActive = ACTIVE_TENANT.includes(b.status) ? 0 : 1;
      if (aActive !== bActive) return aActive - bActive;
      const dateCmp = a.requested_date.localeCompare(b.requested_date);
      if (dateCmp !== 0) return dateCmp;
      return a.start_time.localeCompare(b.start_time);
    }).filter((row) => row.requested_date >= today || ACTIVE_TENANT.includes(row.status) || row.status === 'requested');
  }, [tab, myQuery.data, hostingQuery.data]);

  const pendingCount = useMemo(
    () => (hostingQuery.data ?? []).filter((row) => row.status === 'requested').length,
    [hostingQuery.data],
  );

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['my-visits', userId] });
    void queryClient.invalidateQueries({ queryKey: ['owner-visits', userId] });
  };

  const updateMutation = useMutation({
    mutationFn: (args: { id: string; patch: Parameters<typeof updateVisit>[1] }) =>
      updateVisit(args.id, args.patch),
    onSuccess: () => {
      setActionError(null);
      setRescheduleFor(null);
      invalidate();
    },
    onError: (err) =>
      setActionError(readableServiceError(err, 'Couldn’t update this visit. Please pick another time.')),
  });

  const submitReschedule = (visitId: string) => {
    if (!rDate || !rStart || !rEnd) {
      setActionError('Pick a new date and start/end times.');
      return;
    }
    const window = { date: toISODate(rDate), startTime: toTimeString(rStart), endTime: toTimeString(rEnd) };
    const validation = validateVisitWindow(window, toISODate(new Date()));
    if (validation) {
      setActionError(validation);
      return;
    }
    // Only owners may move a visit (backend guard); tenants cancel and rebook.
    const patch: Parameters<typeof updateVisit>[1] = {
      status: 'rescheduled',
      requested_date: window.date,
      start_time: window.startTime,
      end_time: window.endTime,
      owner_note: rNote.trim() ? rNote.trim() : null,
    };
    updateMutation.mutate({ id: visitId, patch });
  };

  const back = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/discover'));

  if (!isSupabaseConfigured) {
    return (
      <Screen>
        <View style={{ paddingHorizontal: spacing.md }}>
          <ScreenHeader title="Visits" onBack={back} />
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
          <ScreenHeader title="Visits" onBack={back} />
        </View>
        <View style={{ padding: spacing.md }}>
          <EmptyState
            icon={<CalendarClock size={28} color={colors.primary} />}
            title="Sign in to see visits"
            message="Visits you book — and visit requests on your own listings — live on your ZONEST account."
            action={<Button title="Sign in" onPress={() => router.push('/(auth)/login')} />}
          />
        </View>
      </Screen>
    );
  }

  const loading = tab === 'mine' ? myQuery.isLoading : hostingQuery.isLoading;

  return (
    <Screen scrollable={false} edges={['top', 'left', 'right']}>
      <View style={{ paddingHorizontal: spacing.md }}>
        <ScreenHeader title="Visits" subtitle="Viewings you booked and viewings you host" onBack={back} />
        <SegmentedControl<Tab>
          options={[
            { label: 'My visits', value: 'mine' },
            { label: pendingCount > 0 ? `Hosting · ${pendingCount} new` : 'Hosting', value: 'hosting' },
          ]}
          value={tab}
          onChange={setTab}
          accessibilityLabel="Visits: booked by me or hosted by me"
        />
      </View>

      <FlatList
        data={rows}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: spacing.md, paddingBottom: spacing.xl, gap: spacing.md }}
        ListEmptyComponent={
          loading ? undefined : (
            <EmptyState
              icon={<CalendarClock size={28} color={colors.primary} />}
              title={tab === 'mine' ? 'No upcoming visits' : 'Nothing to host yet'}
              message={
                tab === 'mine'
                  ? 'Schedule a visit from any listing and it will appear here with the owner’s response.'
                  : 'When tenants request visits to your homes, confirm, reschedule or decline them here.'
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
          const status = item.status;
          const canReschedule = ACTIVE_TENANT.includes(status);
          const isRescheduling = rescheduleFor === item.id;
          return (
            <Card>
              <View style={{ gap: spacing.sm }}>
                <Pressable
                  accessibilityLabel={`${item.property_title}, visit ${VISIT_STATUS_LABELS[status] ?? status}, ${formatVisitDate(item.requested_date)}`}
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
                    <View style={{ width: 56, height: 56, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceElevated }}>
                      <Building2 size={22} color={colors.textFaint} />
                    </View>
                  )}
                  <View style={{ flex: 1, gap: 2 }}>
                    <ZText variant="bodyMedium" numberOfLines={1}>
                      {item.property_title}
                    </ZText>
                    <ZText variant="caption" muted numberOfLines={1}>
                      {`${formatVisitDate(item.requested_date)} · ${formatTimeLabel(item.start_time)}–${formatTimeLabel(item.end_time)}`}
                    </ZText>
                    <ZText variant="caption" faint>
                      {`${[item.property_locality, item.property_city].filter(Boolean).join(', ')} · ${formatMonthlyCost(item.monthly_known_total)}`}
                    </ZText>
                  </View>
                  <View
                    style={{
                      paddingHorizontal: spacing.sm,
                      paddingVertical: 4,
                      borderRadius: radius.pill,
                      backgroundColor: status === 'requested' ? colors.primary : colors.surfaceElevated,
                      borderWidth: 1,
                      borderColor: status === 'requested' ? colors.primary : colors.border,
                    }}
                  >
                    <ZText variant="caption" color={status === 'requested' ? colors.onPrimary : colors.text} style={{ fontSize: 11, lineHeight: 14 }}>
                      {VISIT_STATUS_LABELS[status] ?? status}
                    </ZText>
                  </View>
                </Pressable>

                {expanded ? (
                  <View style={{ gap: spacing.sm }}>
                    {item.message ? (
                      <ZText variant="body">
                        {`Tenant’s note: ${item.message}`}
                      </ZText>
                    ) : null}
                    {item.owner_note ? (
                      <ZText variant="body">
                        {`Owner’s note: ${item.owner_note}`}
                      </ZText>
                    ) : null}
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                      <Button title="View home" variant="secondary" onPress={() => router.push(`/property/${item.property_id}`)} accessibilityLabel={`View ${item.property_title}`} />
                      {tab === 'hosting' && status === 'requested' ? (
                        <>
                          <Button title="Confirm" onPress={() => updateMutation.mutate({ id: item.id, patch: { status: 'confirmed' } })} accessibilityLabel="Confirm this visit" />
                          <Button title="Decline" variant="danger" onPress={() => updateMutation.mutate({ id: item.id, patch: { status: 'declined' } })} accessibilityLabel="Decline this visit" />
                        </>
                      ) : null}
                      {tab === 'hosting' && status === 'confirmed' ? (
                        <Button title="Mark completed" variant="secondary" onPress={() => updateMutation.mutate({ id: item.id, patch: { status: 'completed' } })} accessibilityLabel="Mark visit completed" />
                      ) : null}
                      {canReschedule && tab === 'hosting' ? (
                        <Button
                          title="Propose new time"
                          variant="secondary"
                          onPress={() => {
                            setRescheduleFor(isRescheduling ? null : item.id);
                            setActionError(null);
                          }}
                          accessibilityLabel="Propose a new date and time"
                        />
                      ) : null}
                      {canReschedule && tab === 'mine' ? (
                        <Button
                          title="Cancel & book a new time"
                          variant="secondary"
                          onPress={() =>
                            updateMutation.mutate(
                              { id: item.id, patch: { status: 'cancelled' } },
                              {
                                onSuccess: () => router.push(`/property/${item.property_id}`),
                              },
                            )
                          }
                          accessibilityLabel="Cancel this visit and book a different time"
                        />
                      ) : null}
                      {status === 'requested' || status === 'confirmed' || status === 'rescheduled' ? (
                        <Button
                          title="Cancel visit"
                          variant="ghost"
                          onPress={() => updateMutation.mutate({ id: item.id, patch: { status: 'cancelled' } })}
                          accessibilityLabel="Cancel this visit"
                        />
                      ) : null}
                    </View>

                    {tab === 'mine' && canReschedule ? (
                      <ZText variant="caption" muted>
                        Need a different time? Cancel this request and book a new time from the listing — the owner can also propose a new time to you here.
                      </ZText>
                    ) : null}
                    {isRescheduling && tab === 'hosting' ? (
                      <View style={{ gap: spacing.sm, paddingTop: spacing.xs }}>
                        <DateTimeField label="New date" mode="date" value={rDate} minimumDate={new Date()} placeholder="Choose a date" onChange={setRDate} accessibilityLabel="New visit date" />
                        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                          <View style={{ flex: 1 }}>
                            <DateTimeField label="From" mode="time" value={rStart} placeholder="Start" onChange={setRStart} accessibilityLabel="New visit start time" />
                          </View>
                          <View style={{ flex: 1 }}>
                            <DateTimeField label="Until" mode="time" value={rEnd} placeholder="End" onChange={setREnd} accessibilityLabel="New visit end time" />
                          </View>
                        </View>
                        <TextField
                          label="Note to the tenant (optional)"
                          value={rNote}
                          onChangeText={setRNote}
                          accessibilityLabel="Note about the new time"
                        />
                        <Button
                          title="Send new time to tenant"
                          onPress={() => submitReschedule(item.id)}
                          loading={updateMutation.isPending}
                          accessibilityLabel="Submit the new visit time"
                        />
                      </View>
                    ) : null}
                  </View>
                ) : null}
              </View>
            </Card>
          );
        }}
      />
      {actionError ? (
        <View style={{ paddingHorizontal: spacing.md, paddingBottom: spacing.md }}>
          <ZText variant="caption" color={colors.error} accessibilityLiveRegion="assertive">
            {actionError}
          </ZText>
        </View>
      ) : null}
    </Screen>
  );
}
