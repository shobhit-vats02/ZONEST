import { ShieldCheck } from 'lucide-react-native';
import { View } from 'react-native';

import { ZText } from '@/components/ui/ZText';
import { spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeContext';

/** "ID verified" pill. Renders nothing unless the member is verified. */
export function VerifiedBadge({ verified }: { verified: boolean }) {
  const { colors } = useTheme();
  if (!verified) return null;
  return (
    <View
      accessible
      accessibilityLabel="ID verified"
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.xs,
        backgroundColor: colors.successSurface,
        borderRadius: 999,
        paddingHorizontal: spacing.sm,
        paddingVertical: spacing.xs,
        alignSelf: 'flex-start',
      }}
    >
      <ShieldCheck size={12} color={colors.success} />
      <ZText variant="caption" color={colors.success}>
        ID verified
      </ZText>
    </View>
  );
}
