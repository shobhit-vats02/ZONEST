import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CalendarCheck, CheckCircle2, Flag, MessageCircle } from 'lucide-react-native';
import { useMemo, useState, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Card';
import { DateTimeField } from '@/components/ui/DateTimeField';
import { TextField } from '@/components/ui/TextField';
import { ZText } from '@/components/ui/ZText';
import { REPORT_CATEGORIES } from '@/features/properties/propertyConstants';
import type { AvailabilitySlot, Property } from '@/features/properties/propertyTypes';
import {
  formatTimeLabel,
  formatVisitDate,
  toISODate,
  toTimeString,
  validateVisitWindow,
} from '@/features/properties/visitUtils';
import {
  createEnquiry,
  createListingReport,
  createVisit,
  readableServiceError,
} from '@/services/engagementService';
import { radius, spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeContext';

export function SheetShell({
  visible,
  title,
  onClose,
  children,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingHorizontal: spacing.md,
            paddingTop: spacing.md,
            paddingBottom: spacing.sm,
          }}
        >
          <ZText variant="subheading">{title}</ZText>
          <Pressable
            accessibilityLabel={`Close ${title}`}
            accessibilityRole="button"
            hitSlop={8}
            onPress={onClose}
            style={{
              width: 40,
              height: 40,
              borderRadius: radius.pill,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: colors.surfaceElevated,
              borderWidth: 1,
              borderColor: colors.border,
            }}
          >
            <ZText variant="bodyMedium">✕</ZText>
          </Pressable>
        </View>
        {children}
      </View>
    </Modal>
  );
}

export function SuccessPanel({ title, message, onDone }: { title: string; message: string; onDone: () => void }) {
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.lg, gap: spacing.md }}>
      <CheckCircle2 size={56} color={colors.success} />
      <ZText variant="heading" align="center">
        {title}
      </ZText>
      <ZText variant="body" muted align="center">
        {message}
      </ZText>
      <Button title="Done" onPress={onDone} accessibilityLabel="Done" />
    </View>
  );
}

// --- Enquiry --------------------------------------------------------------------

interface EnquirySheetProps {
  visible: boolean;
  property: Pick<Property, 'id' | 'title' | 'owner_id'>;
  userId: string | null;
  onClose: () => void;
  onRequireSignIn: () => void;
}

export function EnquirySheet({ visible, property, userId, onClose, onRequireSignIn }: EnquirySheetProps) {
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setSent(false);
      setError(null);
    }
  }

  const mutation = useMutation({
    mutationFn: () =>
      createEnquiry({
        tenantId: userId as string,
        ownerId: property.owner_id,
        propertyId: property.id,
        message,
      }),
    onSuccess: () => {
      setSent(true);
      void queryClient.invalidateQueries({ queryKey: ['my-enquiries', userId] });
      void queryClient.invalidateQueries({ queryKey: ['owner-enquiries', property.owner_id] });
    },
    onError: (err) => setError(readableServiceError(err, 'Couldn’t send your enquiry. Please try again.')),
  });

  const trimmed = message.trim();
  const canSend = trimmed.length >= 10 && trimmed.length <= 2000 && !mutation.isPending;

  const submit = () => {
    if (!userId) {
      onRequireSignIn();
      return;
    }
    if (trimmed.length < 10) {
      setError('Write at least 10 characters — who you are and what you’d like to know helps the owner reply.');
      return;
    }
    setError(null);
    mutation.mutate();
  };

  return (
    <SheetShell visible={visible} title="Enquire about this home" onClose={onClose}>
      {sent ? (
        <SuccessPanel
          title="Enquiry sent"
          message={`The owner of “${property.title}” can now see your message. Track replies and status under My enquiries.`}
          onDone={onClose}
        />
      ) : (
        <ScrollView
          contentContainerStyle={{ padding: spacing.md, gap: spacing.md }}
          keyboardShouldPersistTaps="handled"
        >
          <View style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' }}>
            <MessageCircle size={20} color={colors.primary} />
            <ZText variant="body" muted style={{ flex: 1 }}>
              {`Ask the owner about availability, moving in, or anything the listing doesn’t cover. Your email and phone stay private until you choose to share them.`}
            </ZText>
          </View>
          <TextField
            label="Your message"
            placeholder="Hi! I’m a student looking for a room near… Is it available from…?"
            value={message}
            onChangeText={setMessage}
            multiline
            numberOfLines={5}
            error={error}
            hint={`${trimmed.length}/2000 · minimum 10 characters`}
            accessibilityLabel="Enquiry message to the owner"
          />
          <Button
            title={mutation.isPending ? 'Sending…' : 'Send enquiry'}
            onPress={submit}
            loading={mutation.isPending}
            disabled={!canSend}
            accessibilityLabel="Send enquiry to owner"
          />
          {!userId ? (
            <ZText variant="caption" muted align="center">
              You’ll be asked to sign in before sending.
            </ZText>
          ) : null}
        </ScrollView>
      )}
    </SheetShell>
  );
}

// --- Visit scheduling -------------------------------------------------------------

interface VisitSchedulerSheetProps {
  visible: boolean;
  property: Pick<Property, 'id' | 'title' | 'owner_id'>;
  userId: string | null;
  slots: AvailabilitySlot[];
  onClose: () => void;
  onRequireSignIn: () => void;
}

export function VisitSchedulerSheet({
  visible,
  property,
  userId,
  slots,
  onClose,
  onRequireSignIn,
}: VisitSchedulerSheetProps) {
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const [date, setDate] = useState<Date | null>(null);
  const [startTime, setStartTime] = useState<Date | null>(null);
  const [endTime, setEndTime] = useState<Date | null>(null);
  const [message, setMessage] = useState('');
  const [selectedSlotId, setSelectedSlotId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setSent(false);
      setError(null);
      setSelectedSlotId(null);
    }
  }

  const window = useMemo(() => {
    if (!date || !startTime || !endTime) return null;
    return {
      date: toISODate(date),
      startTime: toTimeString(startTime),
      endTime: toTimeString(endTime),
    };
  }, [date, startTime, endTime]);

  const windowError = useMemo(() => {
    if (!window) return null;
    return validateVisitWindow(window, toISODate(new Date()));
  }, [window]);

  const mutation = useMutation({
    mutationFn: () =>
      createVisit({
        tenantId: userId as string,
        ownerId: property.owner_id,
        propertyId: property.id,
        window: window as NonNullable<typeof window>,
        message: message.trim() ? message : undefined,
        slotId: selectedSlotId,
      }),
    onSuccess: () => {
      setSent(true);
      void queryClient.invalidateQueries({ queryKey: ['my-visits', userId] });
      void queryClient.invalidateQueries({ queryKey: ['owner-visits', property.owner_id] });
      void queryClient.invalidateQueries({ queryKey: ['property-slots', property.id] });
    },
    onError: (err) =>
      setError(readableServiceError(err, 'Couldn’t request this visit. Please try another time.')),
  });

  const submit = () => {
    if (!userId) {
      onRequireSignIn();
      return;
    }
    if (!window) {
      setError('Pick a date and a start and end time for your visit.');
      return;
    }
    if (windowError) {
      setError(windowError);
      return;
    }
    setError(null);
    mutation.mutate();
  };

  const pickSlot = (slot: AvailabilitySlot) => {
    setSelectedSlotId(slot.id);
    const [year, month, day] = slot.slot_date.split('-').map(Number);
    const [sh, sm] = slot.start_time.split(':').map(Number);
    const [eh, em] = slot.end_time.split(':').map(Number);
    const base = new Date(year ?? 2026, (month ?? 1) - 1, day ?? 1);
    setDate(base);
    setStartTime(new Date(year ?? 2026, (month ?? 1) - 1, day ?? 1, sh ?? 10, sm ?? 0));
    setEndTime(new Date(year ?? 2026, (month ?? 1) - 1, day ?? 1, eh ?? 11, em ?? 0));
  };

  return (
    <SheetShell visible={visible} title="Schedule a visit" onClose={onClose}>
      {sent && window ? (
        <SuccessPanel
          title="Visit requested"
          message={`You asked to visit on ${formatVisitDate(window.date)}, ${formatTimeLabel(window.startTime)}–${formatTimeLabel(window.endTime)}. The owner confirms or suggests a new time — track it under My visits.`}
          onDone={onClose}
        />
      ) : (
        <ScrollView
          contentContainerStyle={{ padding: spacing.md, gap: spacing.md }}
          keyboardShouldPersistTaps="handled"
        >
          <View style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' }}>
            <CalendarCheck size={20} color={colors.primary} />
            <ZText variant="body" muted style={{ flex: 1 }}>
              Pick a time that works for you. If the owner has published visiting slots, tap one to use it.
            </ZText>
          </View>

          {slots.length > 0 ? (
            <View style={{ gap: spacing.sm }}>
              <ZText variant="label" muted>
                OWNER’S VISITING SLOTS
              </ZText>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                {slots.slice(0, 8).map((slot) => {
                  const selected = selectedSlotId === slot.id;
                  return (
                    <Pressable
                      key={slot.id}
                      accessibilityLabel={`Use owner slot ${formatVisitDate(slot.slot_date)}, ${formatTimeLabel(slot.start_time)} to ${formatTimeLabel(slot.end_time)}`}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      onPress={() => pickSlot(slot)}
                      style={{
                        paddingHorizontal: spacing.sm,
                        paddingVertical: 8,
                        borderRadius: radius.pill,
                        backgroundColor: selected ? colors.primary : colors.surfaceElevated,
                        borderWidth: 1,
                        borderColor: selected ? colors.primary : colors.border,
                      }}
                    >
                      <ZText
                        variant="caption"
                        color={selected ? colors.onPrimary : colors.text}
                        style={{ fontSize: 12, lineHeight: 16 }}
                      >
                        {`${formatVisitDate(slot.slot_date)} · ${formatTimeLabel(slot.start_time)}`}
                      </ZText>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}

          <DateTimeField
            label="Visit date"
            mode="date"
            value={date}
            minimumDate={new Date()}
            placeholder="Choose a date"
            onChange={setDate}
            accessibilityLabel="Visit date"
          />
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            <View style={{ flex: 1 }}>
              <DateTimeField
                label="From"
                mode="time"
                value={startTime}
                placeholder="Start"
                onChange={(value) => {
                  setStartTime(value);
                  if (!endTime) {
                    const next = new Date(value);
                    next.setMinutes(next.getMinutes() + 30);
                    setEndTime(next);
                  }
                }}
                accessibilityLabel="Visit start time"
              />
            </View>
            <View style={{ flex: 1 }}>
              <DateTimeField
                label="Until"
                mode="time"
                value={endTime}
                placeholder="End"
                onChange={setEndTime}
                accessibilityLabel="Visit end time"
              />
            </View>
          </View>
          {windowError ? (
            <ZText variant="caption" color={colors.warning} accessibilityLiveRegion="polite">
              {windowError}
            </ZText>
          ) : null}
          <TextField
            label="Anything the owner should know? (optional)"
            placeholder="I’ll be coming with a friend / I need wheelchair access…"
            value={message}
            onChangeText={setMessage}
            multiline
            numberOfLines={3}
            accessibilityLabel="Optional note for the owner about this visit"
          />
          {error ? (
            <ZText variant="caption" color={colors.error} accessibilityLiveRegion="assertive">
              {error}
            </ZText>
          ) : null}
          <Button
            title={mutation.isPending ? 'Requesting…' : 'Request visit'}
            onPress={submit}
            loading={mutation.isPending}
            accessibilityLabel="Request this visit"
          />
        </ScrollView>
      )}
    </SheetShell>
  );
}

// --- Report -----------------------------------------------------------------------

interface ReportSheetProps {
  visible: boolean;
  property: Pick<Property, 'id' | 'title' | 'owner_id'>;
  userId: string | null;
  onClose: () => void;
  onRequireSignIn: () => void;
}

export function ReportSheet({ visible, property, userId, onClose, onRequireSignIn }: ReportSheetProps) {
  const { colors } = useTheme();
  const [category, setCategory] = useState<string | null>(null);
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setCategory(null);
      setDescription('');
      setError(null);
      setSent(false);
    }
  }

  const mutation = useMutation({
    mutationFn: () =>
      createListingReport({
        reporterId: userId as string,
        propertyId: property.id,
        ownerId: property.owner_id,
        category: category as string,
        description: description.trim() ? description : undefined,
      }),
    onSuccess: () => setSent(true),
    onError: (err) => setError(readableServiceError(err, 'Couldn’t submit your report. Please try again.')),
  });

  const submit = () => {
    if (!userId) {
      onRequireSignIn();
      return;
    }
    if (!category) {
      setError('Choose what’s wrong with this listing.');
      return;
    }
    setError(null);
    mutation.mutate();
  };

  return (
    <SheetShell visible={visible} title="Report this listing" onClose={onClose}>
      {sent ? (
        <SuccessPanel
          title="Report recorded"
          message="Thanks for flagging this. Reports are reviewed by the ZONEST trust & safety team; listings that break policy are paused or removed."
          onDone={onClose}
        />
      ) : (
        <ScrollView contentContainerStyle={{ padding: spacing.md, gap: spacing.md }} keyboardShouldPersistTaps="handled">
          <View style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' }}>
            <Flag size={20} color={colors.warning} />
            <ZText variant="body" muted style={{ flex: 1 }}>
              Reporting is anonymous to the owner. Only report listings that look fake, misleading or unsafe — not price
              disagreements.
            </ZText>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
            {REPORT_CATEGORIES.map((item) => (
              <Chip
                key={item.key}
                label={item.label}
                selected={category === item.key}
                onPress={() => setCategory(item.key)}
              />
            ))}
          </View>
          <TextField
            label="Details (optional)"
            placeholder="Anything that helps us verify — screenshots aren’t needed."
            value={description}
            onChangeText={setDescription}
            multiline
            numberOfLines={4}
            accessibilityLabel="Additional report details"
          />
          {error ? (
            <ZText variant="caption" color={colors.error} accessibilityLiveRegion="assertive">
              {error}
            </ZText>
          ) : null}
          <Button
            title={mutation.isPending ? 'Submitting…' : 'Submit report'}
            variant="danger"
            onPress={submit}
            loading={mutation.isPending}
            accessibilityLabel="Submit listing report"
          />
        </ScrollView>
      )}
    </SheetShell>
  );
}
