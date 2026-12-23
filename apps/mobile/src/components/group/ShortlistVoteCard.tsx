import { Check, ThumbsDown, ThumbsUp, Trash2, Wallet } from 'lucide-react-native';
import { View } from 'react-native';

import { PropertyCard } from '@/components/property/PropertyCard';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ZText } from '@/components/ui/ZText';
import type { PropertyBudgetFit } from '@/features/groups/groupCompatibility';
import type { GroupVote, VoteTally } from '@/features/groups/groupTypes';
import { formatINR } from '@/features/properties/costBreakdown';
import type { PropertyWithMedia } from '@/features/properties/propertyTypes';
import { spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeContext';

interface ShortlistVoteCardProps {
  property: PropertyWithMedia;
  tally: VoteTally;
  fit: PropertyBudgetFit;
  /** False when no member has stated a budget maximum yet. */
  sharedBudgetKnown: boolean;
  voteBusy: boolean;
  onPress: () => void;
  onVote: (vote: GroupVote) => void;
  onRemove?: () => void;
  removeBusy?: boolean;
}

/**
 * One shared-shortlist home: the standard property card plus the
 * group's vote tally, budget-fit line, and remove action.
 */
export function ShortlistVoteCard({
  property,
  tally,
  fit,
  sharedBudgetKnown,
  voteBusy,
  onPress,
  onVote,
  onRemove,
  removeBusy = false,
}: ShortlistVoteCardProps) {
  const { colors } = useTheme();
  const majorityApprove = tally.approve > tally.pass;
  const tieDeciding = tally.totalVotes > 0 && tally.approve === tally.pass;

  return (
    <View style={{ gap: spacing.sm }}>
      <PropertyCard property={property} onPress={onPress} />
      <Card>
        <View style={{ gap: spacing.sm }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
            <Wallet size={16} color={sharedBudgetKnown && fit.fits ? colors.success : colors.warning} />
            <ZText variant="caption" style={{ flex: 1 }}>
              {sharedBudgetKnown
                ? fit.fits
                  ? `Fits the shared budget (~${fit.perPersonShare != null ? formatINR(fit.perPersonShare) : '—'} each)`
                  : `${formatINR(fit.overBy)}/mo over the shared budget`
                : 'Add budget maximums to check this home against the shared budget'}
            </ZText>
          </View>

          <ZText variant="caption" muted>
            {tally.totalVotes === 0
              ? 'No votes yet — be the first to weigh in.'
              : `${tally.approve} approve · ${tally.pass} pass${majorityApprove ? ' · group leans approve' : tieDeciding ? ' · tied' : ''}`}
          </ZText>

          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            <Button
              title="Approve"
              variant={tally.myVote === 'approve' ? 'primary' : 'secondary'}
              leadingIcon={<ThumbsUp size={16} color={tally.myVote === 'approve' ? colors.onPrimary : colors.primary} />}
              onPress={() => onVote('approve')}
              loading={voteBusy && tally.myVote === 'approve'}
              disabled={voteBusy}
              style={{ flex: 1 }}
              accessibilityLabel={`Approve ${property.title}`}
            />
            <Button
              title="Pass"
              variant={tally.myVote === 'pass' ? 'danger' : 'secondary'}
              leadingIcon={<ThumbsDown size={16} color={tally.myVote === 'pass' ? colors.onPrimary : colors.text} />}
              onPress={() => onVote('pass')}
              loading={voteBusy && tally.myVote === 'pass'}
              disabled={voteBusy}
              style={{ flex: 1 }}
              accessibilityLabel={`Pass on ${property.title}`}
            />
          </View>

          {tally.myVote ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
              <Check size={14} color={colors.success} />
              <ZText variant="caption" color={colors.success}>
                You voted {tally.myVote === 'approve' ? 'approve' : 'pass'}
              </ZText>
            </View>
          ) : null}

          {onRemove ? (
            <Button
              title="Remove from shortlist"
              variant="ghost"
              leadingIcon={<Trash2 size={16} color={colors.error} />}
              onPress={onRemove}
              loading={removeBusy}
              disabled={removeBusy}
              accessibilityLabel={`Remove ${property.title} from the group shortlist`}
            />
          ) : null}

        </View>
      </Card>
    </View>
  );
}
