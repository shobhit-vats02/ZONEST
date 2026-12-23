import { useMutation } from '@tanstack/react-query';
import { Flag } from 'lucide-react-native';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { SheetShell, SuccessPanel } from '@/components/property/EngagementSheets';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Card';
import { TextField } from '@/components/ui/TextField';
import { ZText } from '@/components/ui/ZText';
import { USER_REPORT_CATEGORIES } from '@/features/trust/trustConstants';
import type { UserReportCategory } from '@/features/trust/trustTypes';
import { trackEvent } from '@/services/analyticsService';
import { readableTrustError, reportUser } from '@/services/trustService';
import { spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeContext';

interface UserReportSheetProps {
  visible: boolean;
  reportedUserId: string;
  reportedName: string;
  connectionId?: string | null;
  userId: string | null;
  onClose: () => void;
}

/**
 * Report-a-person sheet (Phase 5), mirroring the Phase 2 listing
 * ReportSheet. Reports are anonymous to the reported member; only
 * the trust & safety queue sees them.
 */
export function UserReportSheet({
  visible,
  reportedUserId,
  reportedName,
  connectionId = null,
  userId,
  onClose,
}: UserReportSheetProps) {
  const { colors } = useTheme();
  const [category, setCategory] = useState<UserReportCategory | null>(null);
  const [details, setDetails] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setCategory(null);
      setDetails('');
      setError(null);
      setSent(false);
    }
  }

  const mutation = useMutation({
    mutationFn: () =>
      reportUser({
        reporterId: userId as string,
        reportedUserId,
        category: category as UserReportCategory,
        details: details.trim() ? details.trim() : null,
        connectionId,
      }),
    onSuccess: () => {
      trackEvent('report_submitted', userId, { kind: 'user' });
      setSent(true);
    },
    onError: (err) =>
      setError(readableTrustError(err, 'Couldn’t submit your report. Please try again.')),
  });

  const submit = () => {
    if (!userId) {
      setError('You need to be signed in to send a report.');
      return;
    }
    if (!category) {
      setError('Choose what happened.');
      return;
    }
    setError(null);
    mutation.mutate();
  };

  return (
    <SheetShell visible={visible} title={`Report ${reportedName}`} onClose={onClose}>
      {sent ? (
        <SuccessPanel
          title="Report recorded"
          message="Thanks for flagging this. Our trust & safety team reviews every report; members who break policy can be suspended."
          onDone={onClose}
        />
      ) : (
        <ScrollView
          contentContainerStyle={{ padding: spacing.md, gap: spacing.md }}
          keyboardShouldPersistTaps="handled"
        >
          <View style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' }}>
            <Flag size={20} color={colors.warning} />
            <ZText variant="body" muted style={{ flex: 1 }}>
              Reporting is anonymous — {reportedName} won’t see who reported them. Block them any
              time to stop all contact instantly.
            </ZText>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
            {USER_REPORT_CATEGORIES.map((item) => (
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
            placeholder="What happened? Screenshots aren’t needed."
            value={details}
            onChangeText={setDetails}
            multiline
            numberOfLines={4}
            maxLength={2000}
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
            disabled={mutation.isPending}
            accessibilityLabel="Submit user report"
          />
        </ScrollView>
      )}
    </SheetShell>
  );
}
