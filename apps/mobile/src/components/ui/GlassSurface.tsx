import { BlurView } from 'expo-blur';
import type { ReactNode } from 'react';
import { Platform, Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { useTheme } from '@/theme/ThemeContext';
import { radius, spacing } from '@/theme/tokens';

interface GlassSurfaceProps {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  intensity?: 'primary' | 'secondary' | 'floating';
  onPress?: () => void;
  accessibilityLabel?: string;
  padded?: boolean;
}

export function GlassSurface({
  children,
  style,
  intensity = 'secondary',
  onPress,
  accessibilityLabel,
  padded = true,
}: GlassSurfaceProps) {
  const { colors, isDark } = useTheme();
  const reduceMotion = useReducedMotion();
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const blurIntensity = intensity === 'primary' ? 38 : intensity === 'floating' ? 62 : 24;
  const padding = padded ? (intensity === 'primary' ? spacing.lg : spacing.md) : 0;
  const radiusValue = intensity === 'floating' ? 999 : intensity === 'primary' ? 28 : radius.lg;
  const webBlurStyle =
    Platform.OS === 'web'
      ? ({
          backdropFilter: `blur(${intensity === 'primary' ? 26 : 18}px) saturate(145%)`,
          WebkitBackdropFilter: `blur(${intensity === 'primary' ? 26 : 18}px) saturate(145%)`,
        } as ViewStyle)
      : undefined;

  const surface = (
    <Animated.View
      style={[
        animatedStyle,
        {
          borderRadius: radiusValue,
          overflow: 'hidden',
          borderWidth: 1,
          borderColor: intensity === 'primary' ? `${colors.primary}55` : colors.border,
          backgroundColor:
            intensity === 'primary'
              ? isDark
                ? '#111820C9'
                : '#FFFFFFD9'
              : isDark
                ? '#0D1319B8'
                : '#FFFFFFC7',
          shadowColor: intensity === 'primary' ? colors.primary : colors.shadow,
          shadowOpacity: intensity === 'primary' ? 0.16 : 0.2,
          shadowRadius: intensity === 'primary' ? 34 : 22,
          shadowOffset: { width: 0, height: intensity === 'primary' ? 16 : 10 },
          elevation: intensity === 'floating' ? 12 : 6,
        },
        webBlurStyle,
        style,
      ]}
    >
      {Platform.OS !== 'web' ? (
        <BlurView
          intensity={blurIntensity}
          tint={isDark ? 'dark' : 'light'}
          style={{ position: 'absolute', inset: 0 } as ViewStyle}
        />
      ) : null}
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          inset: 0,
          borderRadius: radiusValue,
          borderWidth: 1,
          borderColor: `${colors.text}08`,
          backgroundColor: intensity === 'primary' ? `${colors.primary}04` : 'transparent',
        }}
      />
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: 18,
          right: 18,
          top: 0,
          height: 1,
          backgroundColor: `${colors.text}38`,
        }}
      />
      <View style={{ padding }}>{children}</View>
    </Animated.View>
  );

  if (!onPress) return surface;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      onPressIn={() => {
        if (!reduceMotion) {
          // eslint-disable-next-line react-hooks/immutability -- Reanimated shared values are mutable by design.
          scale.value = withSpring(0.985, { damping: 18, stiffness: 380 });
        }
      }}
      onPressOut={() => {
        if (!reduceMotion) {
          // eslint-disable-next-line react-hooks/immutability -- Reanimated shared values are mutable by design.
          scale.value = withSpring(1, { damping: 18, stiffness: 350 });
        }
      }}
      style={{ borderRadius: radiusValue }}
    >
      {surface}
    </Pressable>
  );
}
