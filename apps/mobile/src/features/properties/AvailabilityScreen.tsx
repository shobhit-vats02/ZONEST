import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { CalendarClock, ServerOff } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Alert, FlatList, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/Controls';
import { DateTimeField } from '@/components/ui/DateTimeField';
import { Screen, ScreenHeader } from '@/components/ui/Screen';
import { TextField } from '@/components/ui/TextField';
import { ZText } from '@/components/ui/ZText';
import { BACKEND_NOT_CONFIGURED_MESSAGE, isSupabaseConfigured } from '@/constants/config';
import { useAuthStore } from '@/features/auth/authStore';
import { useOwnSlots, usePropertyDetail } from '@/features/properties/usePropertyQueries';
import {
  formatTimeLabel,
  formatVisitDate,
  toISODate,
  toTimeString,
  validateVisitWindow,
} from '@/features/properties/visitUtils';
import { createSlot, deleteSlot, readableServiceError } from '@/services/engagementService';
import { spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeContext';

export function AvailabilityScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const queryClient = useQueryClient();
  const params = useLocalSearchParams<{ propertyId?: string }>();
  const propertyId = params.propertyId ?? '';
  const user = useAuthStore((state) => state.user);
  const userId = user?.id ?? null;

  const propertyQuery = usePropertyDetail(propertyId || null);
  const property = propertyQuery.data ?? null;
  const slotsQuery = useOwnSlots(userId, propertyId || undefined);

  const [date, setDate] = useState<Date | null>(null);
  const [startTime, setStartTime] = useState<Date | null>(null);
  const [endTime, setEndTime] = useState<Date | null>(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  const window = useMemo(() => {
    if (!date || !startTime || !endTime) return null;
    return { date: toISODate(date), startTime: toTimeString(startTime), endTime: toTimeString(endTime) };
  }, [date, startTime, endTime]);

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['own-slots', userId, propertyId] });
    void queryClient.invalidateQueries({ queryKey: ['property-slots', propertyId] });
  };

  const createMutation = useMutation({
    mutationFn: () =>
      createSlot({
        ownerId: userId as string,
        propertyId,
        date: (window as NonNullable<typeof window>).date,
        startTime: (window as NonNullable<typeof window>).startTime,
        endTime: (window as NonNullable<typeof window>).endTime,
        note: note.trim() ? note : undefined,
      }),
    onSuccess: () => {
      setDate(null);
      setStartTime(null);
      setEndTime(null);
      setNote('');
      setError(null);
      invalidate();
    },
    onError: (err) => setError(readableServiceError(err, 'Couldn’t add this slot.')),
  });

  const deleteMutation = useMutation({
    mutationFn: (slotId: string) => deleteSlot(slotId),
    onSuccess: invalidate,
    onError: (err) => Alert.alert('Couldn’t remove slot', readableServiceError(err, 'Please try again.')),
  });

  const submit = () => {
    if (!window) {
      setError('Pick a date and start/end times for the slot.');
      return;
    }
    const validation = validateVisitWindow(window, toISODate(new Date()));
    if (validation) {
      setError(validation);
      return;
    }
    setError(null);
    createMutation.mutate();
  };

  const back = () => (router.canGoBack() ? router.back() : router.replace('/my-listings'));

  const upcomingSlots = useMemo(() => {
    const today = toISODate(new Date());
    return (slotsQuery.data ?? []).filter((slot) => slot.slot_date >= today);
  }, [slotsQuery.data]);

  if (!isSupabaseConfigured) {
    return (
      <Screen>
        <View style={{ paddingHorizontal: spacing.md }}>
          <ScreenHeader title="Visiting slots" onBack={back} />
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

  return (
    <Screen scrollable={false} edges={['top', 'left', 'right']}>
      <View style={{ paddingHorizontal: spacing.md }}>
        <ScreenHeader
          title="Visiting slots"
          subtitle={property ? `For “${property.title}”` : 'When tenants can visit'}
          onBack={back}
        />
      </View>

      <FlatList
        data={upcomingSlots}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: spacing.md, paddingBottom: spacing.xl, gap: spacing.md }}
        ListHeaderComponent={
          <View style={{ gap: spacing.md }}>
            <Card>
              <View style={{ gap: spacing.sm }}>
                <View style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'center' }}>
                  <CalendarClock size={20} color={colors.primary} />
                  <ZText variant="subheading">Add a visiting window</ZText>
                </View>
                <ZText variant="caption" muted>
                  Tenants see these slots on your listing and can book them in one tap. You still confirm every visit.
                </ZText>
                <DateTimeField label="Date" mode="date" value={date} minimumDate={new Date()} placeholder="Choose a date" onChange={setDate} accessibilityLabel="Slot date" />
                <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                  <View style={{ flex: 1 }}>
                    <DateTimeField label="From" mode="time" value={startTime} placeholder="Start" onChange={setStartTime} accessibilityLabel="Slot start time" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <DateTimeField label="Until" mode="time" value={endTime} placeholder="End" onChange={setEndTime} accessibilityLabel="Slot end time" />
                  </View>
                </View>
                <TextField label="Note (optional)" placeholder="e.g. Gate opens at 5, call on arrival" value={note} onChangeText={setNote} accessibilityLabel="Slot note" />
                {error ? (
                  <ZText variant="caption" color={colors.error} accessibilityLiveRegion="assertive">
                    {error}
                  </ZText>
                ) : null}
                <Button
                  title={createMutation.isPending ? 'Adding…' : 'Add slot'}
                  onPress={submit}
                  loading={createMutation.isPending}
                  accessibilityLabel="Add visiting slot"
                />
              </View>
            </Card>
            <ZText variant="subheading">Upcoming slots</ZText>
          </View>
        }
        ListEmptyComponent={
          slotsQuery.isLoading ? undefined : (
            <EmptyState
              icon={<CalendarClock size={28} color={colors.primary} />}
              title="No upcoming slots"
              message="Add a window above — tenants can still request other times, but listed slots make booking instant."
            />
          )
        }
        renderItem={({ item }) => (
          <Card>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
              <View style={{ flex: 1, gap: 2 }}>
                <ZText variant="bodyMedium">
                  {`${formatVisitDate(item.slot_date)} · ${formatTimeLabel(item.start_time)}–${formatTimeLabel(item.end_time)}`}
                </ZText>
                {item.note ? (
                  <ZText variant="caption" muted>
                    {item.note}
                  </ZText>
                ) : null}
              </View>
              <Button
                title="Remove"
                variant="ghost"
                onPress={() => deleteMutation.mutate(item.id)}
                accessibilityLabel={`Remove slot on ${formatVisitDate(item.slot_date)}`}
              />
            </View>
          </Card>
        )}
      />
    </Screen>
  );
}
