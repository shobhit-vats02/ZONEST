import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { useTheme } from '@/theme/ThemeContext';
import { MIN_TOUCH_TARGET, radius } from '@/theme/tokens';

import { ZText } from '../ui/ZText';

interface IconButtonProps {
  icon: ReactNode;
  accessibilityLabel: string;
  onPress: () => void;
  /** Unread/badge count; only rendered when > 0 so nothing is faked. */
  badgeCount?: number;
  size?: number;
}

export function IconButton({
  icon,
  accessibilityLabel,
  onPress,
  badgeCount = 0,
  size = MIN_TOUCH_TARGET,
}: IconButtonProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        width: size,
        height: size,
        borderRadius: radius.pill,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.surfaceElevated,
        borderWidth: 1,
        borderColor: colors.border,
        opacity: pressed ? 0.8 : 1,
      })}
    >
      {icon}
      {badgeCount > 0 ? (
        <View
          style={{
            position: 'absolute',
            top: 6,
            right: 6,
            minWidth: 18,
            height: 18,
            paddingHorizontal: 4,
            borderRadius: radius.pill,
            backgroundColor: colors.primary,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <ZText
            variant="caption"
            color={colors.onPrimary}
            style={{ fontSize: 10, lineHeight: 12 }}
          >
            {badgeCount > 99 ? '99+' : String(badgeCount)}
          </ZText>
        </View>
      ) : null}
    </Pressable>
  );
}
