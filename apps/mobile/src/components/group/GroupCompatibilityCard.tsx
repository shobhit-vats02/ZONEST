import { CircleAlert, Wallet } from 'lucide-react-native';
import { View } from 'react-native';

import { Card } from '@/components/ui/Card';
import { ZText } from '@/components/ui/ZText';
import type {
  GroupCompatibilityResult,
  SharedBudget,
} from '@/features/groups/groupCompatibility';
import type { GroupMember } from '@/features/groups/groupTypes';
import { formatINR } from '@/features/properties/costBreakdown';
import { scoreLabel } from '@/features/roommates/connectionState';
import { spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeContext';

interface GroupCompatibilityCardProps {
  members: GroupMember[];
  result: GroupCompatibilityResult;
  shared: SharedBudget;
}

function scoreColor(score: number, colors: ReturnType<typeof useTheme>['colors']): string {
  if (score >= 75) return colors.success;
  if (score >= 50) return colors.warning;
  return colors.error;
}

/**
 * Whole-group fit: average pairwise compatibility with a penalty per
 * hard-conflict pair, plus the equal-split shared budget. Conflicts
 * are named pair-by-pair so members can talk them through.
 */
export function GroupCompatibilityCard({ members, result, shared }: GroupCompatibilityCardProps) {
  const { colors } = useTheme();
  const nameById = new Map(members.map((member) => [member.userId, member.displayName ?? 'A member']));
  const hasPairs = result.pairCount > 0;

  return (
    <Card>
      <View style={{ gap: spacing.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
          <ZText
            variant="display"
            color={scoreColor(result.groupScore, colors)}
            accessibilityLabel={`Group fit score ${result.groupScore} out of 100, ${scoreLabel(result.groupScore)}`}
          >
            {result.groupScore}
          </ZText>
          <View style={{ flex: 1, gap: spacing.xs }}>
            <ZText variant="subheading">Group fit</ZText>
            <ZText variant="caption" muted>
              {hasPairs
                ? `${scoreLabel(result.groupScore)} · average ${result.averageScore} across ${result.pairCount} pair${result.pairCount === 1 ? '' : 's'}`
                : 'Invite at least one more member to see group fit.'}
            </ZText>
          </View>
        </View>

        {result.conflictPairs.length > 0 ? (
          <View style={{ gap: spacing.xs }} accessibilityLabel="Compatibility issues to discuss">
            {result.conflictPairs.map((pair) => (
              <View
                key={`${pair.aUserId}-${pair.bUserId}`}
                style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm }}
              >
                <CircleAlert size={16} color={colors.error} style={{ marginTop: 2 }} />
                <ZText variant="caption" style={{ flex: 1 }}>
                  {nameById.get(pair.aUserId) ?? 'A member'} × {nameById.get(pair.bUserId) ?? 'A member'}:{' '}
                  {pair.conflicts.map((conflict) => conflict.label.toLowerCase()).join('; ')}
                </ZText>
              </View>
            ))}
            <ZText variant="caption" muted>
              Each conflicting pair deducts 10 points from the group score.
            </ZText>
          </View>
        ) : null}

        <View style={{ gap: spacing.xs }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
            <Wallet size={16} color={colors.primary} />
            <ZText variant="label">Shared budget (equal split)</ZText>
          </View>
          {shared.totalBudget != null && shared.perPersonBudget != null ? (
            <>
              <ZText variant="bodyMedium">
                {formatINR(shared.totalBudget)}/mo total · {formatINR(shared.perPersonBudget)} each
              </ZText>
              <ZText variant="caption" muted>
                {shared.complete
                  ? 'Based on everyone’s stated maximum. Homes are checked against this total.'
                  : 'Based on members who set a maximum — others haven’t stated one yet.'}
              </ZText>
            </>
          ) : (
            <ZText variant="caption" muted>
              Nobody has set a monthly maximum yet. Add one in your preferences (budget) and the
              group’s shared budget appears here.
            </ZText>
          )}
        </View>

        {hasPairs ? (
          <View style={{ gap: spacing.xs }}>
            <ZText variant="label">Fit per member</ZText>
            {members.map((member) => (
              <View
                key={member.userId}
                style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}
              >
                <ZText variant="caption" style={{ flex: 1 }} numberOfLines={1}>
                  {member.displayName ?? 'ZONEST member'}
                </ZText>
                <ZText
                  variant="caption"
                  color={scoreColor(result.perMemberAverage[member.userId] ?? 0, colors)}
                >
                  {result.perMemberAverage[member.userId] ?? 0}
                </ZText>
              </View>
            ))}
          </View>
        ) : null}
      </View>
    </Card>
  );
}
