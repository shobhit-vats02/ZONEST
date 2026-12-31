import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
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
      <LinearGradient
        pointerEvents="none"
        colors={[
          `${colors.primary}07`,
          'transparent',
          `${colors.secondary}04`,
          colors.background,
        ]}
        locations={[0, 0.3, 0.72, 1]}
        start={{ x: 0.12, y: 0 }}
        end={{ x: 0.9, y: 1 }}
        style={{ position: 'absolute', inset: 0 }}
      />
      <Animated.View
        pointerEvents="none"
        style={[
          {
            position: 'absolute',
            width: 420,
            height: 420,
            borderRadius: 210,
            left: -230,
            top: 40,
            backgroundColor: `${colors.primary}10`,
            shadowColor: colors.primary,
            shadowOpacity: 0.2,
            shadowRadius: 96,
            elevation: 16,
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
            backgroundColor: '#53D8C50D',
            shadowColor: '#53D8C5',
            shadowOpacity: 0.12,
            shadowRadius: 72,
            elevation: 10,
          },
          rightGlowStyle,
        ]}
      />
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: -120,
          right: -120,
          top: '46%',
          height: 1,
          backgroundColor: `${colors.primary}12`,
          transform: [{ rotate: '-18deg' }],
        }}
      />
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: -100,
          right: -100,
          top: '71%',
          height: 1,
          backgroundColor: `${colors.secondary}10`,
          transform: [{ rotate: '24deg' }],
        }}
      />
      {children}
    </View>
  );
}
