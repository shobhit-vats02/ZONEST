import { useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  View,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { useTheme } from '@/theme/ThemeContext';
import { MIN_TOUCH_TARGET, radius, spacing, typography } from '@/theme/tokens';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

interface ButtonProps extends Omit<PressableProps, 'style' | 'children'> {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  loading?: boolean;
  leadingIcon?: ReactNode;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

/**
 * Primary action button with defined states: default, pressed (spring
 * scale, disabled under reduced-motion), focused-visible ring via
 * border, disabled and loading. Haptics are the caller's choice — this
 * component never fires haptics on its own.
 */
export function Button({
  title,
  onPress,
  variant = 'primary',
  loading = false,
  disabled,
  leadingIcon,
  style,
  accessibilityLabel,
  onFocus,
  onBlur,
  ...rest
}: ButtonProps) {
  const { colors } = useTheme();
  const reduceMotion = useReducedMotion();
  const scale = useSharedValue(1);
  const [focused, setFocused] = useState(false);
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const isDisabled = Boolean(disabled || loading);

  const background =
    variant === 'primary'
      ? 'transparent'
      : variant === 'danger'
        ? colors.errorSurface
        : variant === 'secondary'
          ? colors.surfaceElevated
          : 'transparent';
  const borderColor =
    variant === 'danger'
      ? colors.error
      : variant === 'secondary'
        ? colors.borderStrong
        : 'transparent';
  const foreground =
    variant === 'primary'
      ? colors.onPrimary
      : variant === 'danger'
        ? colors.error
        : variant === 'ghost'
          ? colors.primary
          : colors.text;

  return (
    <Animated.View style={[animatedStyle, style]}>
      <Pressable
        {...rest}
        accessibilityLabel={accessibilityLabel ?? title}
        accessibilityRole="button"
        accessibilityState={{ disabled: isDisabled, busy: loading }}
        disabled={isDisabled}
        onPress={onPress}
        onPressIn={() => {
          if (!reduceMotion) {
            // eslint-disable-next-line react-hooks/immutability -- Reanimated shared values are mutable by design; the network animation writes them on the UI thread.
            scale.value = withSpring(0.97, { damping: 20, stiffness: 400 });
          }
        }}
        onPressOut={() => {
          // eslint-disable-next-line react-hooks/immutability -- see onPressIn note above.
          scale.value = withSpring(1, { damping: 18, stiffness: 350 });
        }}
        onFocus={(event) => {
          setFocused(true);
          onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          onBlur?.(event);
        }}
        style={({ pressed }) => [
          {
            minHeight: MIN_TOUCH_TARGET,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: spacing.sm,
            paddingHorizontal: spacing.lg,
            paddingVertical: spacing.md,
            borderRadius: radius.pill,
            backgroundColor: background,
            borderWidth:
              variant === 'primary' || variant === 'secondary' || variant === 'danger' ? 1 : 0,
            borderColor: variant === 'primary' ? `${colors.primary}AA` : borderColor,
            overflow: 'hidden',
            opacity: isDisabled ? 0.55 : pressed ? 0.88 : 1,
            shadowColor: variant === 'primary' ? colors.primary : 'transparent',
            shadowOpacity: variant === 'primary' ? 0.22 : 0,
            shadowRadius: 18,
            shadowOffset: { width: 0, height: 8 },
            elevation: variant === 'primary' ? 6 : 0,
            // Visible focus ring (keyboard/switch navigation), not colour-only.
            outlineWidth: focused ? 2 : 0,
            outlineColor: colors.primary,
            outlineOffset: 2,
          },
        ]}
      >
        {variant === 'primary' ? (
          <LinearGradient
            pointerEvents="none"
            colors={[colors.primary, colors.secondary, '#E7FFAC']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{ position: 'absolute', inset: 0 }}
          />
        ) : null}
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: 18,
            right: 18,
            top: 0,
            height: 1,
            backgroundColor: variant === 'primary' ? '#FFFFFFA8' : 'transparent',
          }}
        />
        {loading ? (
          <ActivityIndicator color={foreground} accessibilityLabel="Loading" />
        ) : leadingIcon ? (
          leadingIcon
        ) : null}
        <Animated.Text
          style={[
            typography.button,
            { color: foreground, flexShrink: 1 },
          ]}
          numberOfLines={1}
        >
          {title}
        </Animated.Text>
      </Pressable>
    </Animated.View>
  );
}
