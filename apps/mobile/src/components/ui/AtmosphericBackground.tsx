import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useEffect } from 'react';

import { useTheme } from '@/theme/ThemeContext';

interface AtmosphericBackgroundProps {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}

export function AtmosphericBackground({ children, style }: AtmosphericBackgroundProps) {
  const { colors } = useTheme();
  const reduceMotion = useReducedMotion();
  const drift = useSharedValue(0);

  useEffect(() => {
    if (reduceMotion) return;
    drift.value = withRepeat(withTiming(1, { duration: 9000 }), -1, true);
  }, [drift, reduceMotion]);

  const leftGlowStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: drift.value * 10 },
      { translateY: drift.value * -8 },
      { scale: 1 + drift.value * 0.04 },
    ],
  }));

  const rightGlowStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: drift.value * -12 },
      { translateY: drift.value * 10 },
    ],
  }));

  return (
    <View style={[{ flex: 1, backgroundColor: colors.background, overflow: 'hidden' }, style]}>
      <Animated.View
        pointerEvents="none"
        style={[
          {
            position: 'absolute',
            width: 320,
            height: 320,
            borderRadius: 160,
            left: -170,
            top: 80,
            backgroundColor: `${colors.primary}12`,
          },
          leftGlowStyle,
        ]}
      />
      <Animated.View
        pointerEvents="none"
        style={[
          {
            position: 'absolute',
            width: 280,
            height: 280,
            borderRadius: 140,
            right: -180,
            bottom: 180,
            backgroundColor: '#2DD4BF0A',
          },
          rightGlowStyle,
        ]}
      />
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: 18,
          right: 18,
          top: 260,
          height: 1,
          backgroundColor: `${colors.primary}0F`,
          transform: [{ rotate: '-18deg' }],
        }}
      />
      {children}
    </View>
  );
}
