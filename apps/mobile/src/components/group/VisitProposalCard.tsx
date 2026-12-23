import { CalendarClock, Check, X } from 'lucide-react-native';
import { View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ZText } from '@/components/ui/ZText';
import type { ProposalResponse, ProposalWithResponses } from '@/features/groups/groupTypes';
import { spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeContext';

interface VisitProposalCardProps {
  proposal: ProposalWithResponses;
  memberNameById: ReadonlyMap<string, string>;
  canCancel: boolean;
  busy: boolean;
  onRespond: (response: ProposalResponse) => void;
  onCancel: () => void;
}

function formatTime(time: string): string {
  const parsed = new Date(`1970-01-01T${time}`);
  if (Number.isNaN(parsed.getTime())) return time.slice(0, 5);
  return parsed.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true });
}

function formatDate(date: string): string {
  const parsed = new Date(`${date}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) return date;
  return parsed.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
}

/** One proposed group viewing with going / can’t-go coordination. */
export function VisitProposalCard({
  proposal,
  memberNameById,
  canCancel,
  busy,
  onRespond,
  onCancel,
}: VisitProposalCardProps) {
  const { colors } = useTheme();
  const cancelled = proposal.status === 'cancelled';
  const proposerName = memberNameById.get(proposal.proposedBy) ?? 'A member';
  const goingNames = proposal.responses
    .filter((r) => r.response === 'going')
    .map((r) => memberNameById.get(r.userId) ?? 'A member');
  const cantGoNames = proposal.responses
    .filter((r) => r.response === 'cant_go')
    .map((r) => memberNameById.get(r.userId) ?? 'A member');

  return (
    <Card>
      <View style={{ gap: spacing.sm }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          <CalendarClock size={18} color={cancelled ? colors.textFaint : colors.primary} />
          <ZText variant="subheading" style={{ flex: 1 }} numberOfLines={1}>
            {proposal.propertyTitle ?? 'A shortlisted home'}
          </ZText>
          {cancelled ? (
            <ZText variant="label" color={colors.error}>
              Cancelled
            </ZText>
          ) : null}
        </View>

        <ZText variant="bodyMedium">
          {formatDate(proposal.requestedDate)} · {formatTime(proposal.startTime)}–{formatTime(proposal.endTime)}
        </ZText>
        <ZText variant="caption" muted>
          Proposed by {proposerName}
          {proposal.note ? ` · “${proposal.note}”` : ''}
        </ZText>

        <ZText variant="caption">
          {proposal.goingCount} going · {proposal.cantGoCount} can’t go
        </ZText>
        {goingNames.length > 0 ? (
          <ZText variant="caption" muted numberOfLines={2}>
            Going: {goingNames.join(', ')}
          </ZText>
        ) : null}
        {cantGoNames.length > 0 ? (
          <ZText variant="caption" muted numberOfLines={2}>
            Can’t go: {cantGoNames.join(', ')}
          </ZText>
        ) : null}

        {!cancelled ? (
          <View style={{ gap: spacing.sm }}>
            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              <Button
                title="I’m going"
                variant={proposal.myResponse === 'going' ? 'primary' : 'secondary'}
                leadingIcon={<Check size={16} color={proposal.myResponse === 'going' ? colors.onPrimary : colors.success} />}
                onPress={() => onRespond('going')}
                loading={busy && proposal.myResponse === 'going'}
                disabled={busy}
                style={{ flex: 1 }}
                accessibilityLabel="Respond: I am going"
              />
              <Button
                title="Can’t go"
                variant={proposal.myResponse === 'cant_go' ? 'danger' : 'secondary'}
                leadingIcon={<X size={16} color={proposal.myResponse === 'cant_go' ? colors.onPrimary : colors.text} />}
                onPress={() => onRespond('cant_go')}
                loading={busy && proposal.myResponse === 'cant_go'}
                disabled={busy}
                style={{ flex: 1 }}
                accessibilityLabel="Respond: I can't go"
              />
            </View>
            {canCancel ? (
              <Button
                title="Cancel this proposal"
                variant="ghost"
                onPress={onCancel}
                loading={busy}
                disabled={busy}
                accessibilityLabel="Cancel this visit proposal"
              />
            ) : null}
          </View>
        ) : null}
      </View>
    </Card>
  );
}
