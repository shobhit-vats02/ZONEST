import { Mail, ShieldCheck, Users } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { Card } from '@/components/ui/Card';
import { ZText } from '@/components/ui/ZText';
import type { GroupSummary } from '@/features/groups/groupTypes';
import { spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeContext';

interface GroupCardProps {
  group: GroupSummary;
  onPress: () => void;
}

export function GroupCard({ group, onPress }: GroupCardProps) {
  const { colors } = useTheme();
  const memberLabel = group.memberCount === 1 ? '1 member' : `${group.memberCount} members`;
  const pendingLabel =
    group.pendingInvitationsForMe === 1
      ? '1 invitation waiting'
      : `${group.pendingInvitationsForMe} invitations waiting`;

  return (
    <Pressable
      accessibilityLabel={`${group.name}, ${memberLabel}, you are ${group.myRole}`}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({ opacity: pressed ? 0.9 : 1 })}
    >
      <Card>
        <View style={{ gap: spacing.sm }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
            <Users size={20} color={colors.primary} />
            <ZText variant="subheading" style={{ flex: 1 }} numberOfLines={1}>
              {group.name}
            </ZText>
            {group.myRole === 'admin' ? (
              <View
                accessible
                accessibilityLabel="You are the group admin"
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: spacing.xs,
                  backgroundColor: colors.successSurface,
                  borderRadius: 999,
                  paddingHorizontal: spacing.sm,
                  paddingVertical: spacing.xs,
                }}
              >
                <ShieldCheck size={12} color={colors.success} />
                <ZText variant="caption" color={colors.success}>
                  Admin
                </ZText>
              </View>
            ) : null}
          </View>
          <ZText variant="caption" muted>
            {memberLabel}
            {group.pendingInvitationsForMe > 0 ? ` · ${pendingLabel}` : ''}
          </ZText>
          {group.pendingInvitationsForMe > 0 ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
              <Mail size={14} color={colors.warning} />
              <ZText variant="caption" color={colors.warning}>
                Tap to review your invitation
              </ZText>
            </View>
          ) : null}
        </View>
      </Card>
    </Pressable>
  );
}
