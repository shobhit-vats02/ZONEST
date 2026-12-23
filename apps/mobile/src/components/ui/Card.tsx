import type { ReactNode } from 'react';
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import { Check } from 'lucide-react-native';

import { useTheme } from '@/theme/ThemeContext';
import { elevation, radius, spacing } from '@/theme/tokens';

import { ZText } from './ZText';

interface CardProps {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  padded?: boolean;
}

/** Static elevated surface. */
export function Card({ children, style, padded = true }: CardProps) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderWidth: 1,
          borderRadius: radius.lg,
          padding: padded ? spacing.lg : 0,
          shadowColor: colors.shadow,
          shadowOpacity: elevation.card.shadowOpacity,
          shadowRadius: elevation.card.shadowRadius,
          shadowOffset: elevation.card.shadowOffset,
          elevation: elevation.card.elevation,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

interface SelectorCardProps {
  title: string;
  description?: string;
  icon: ReactNode;
  selected: boolean;
  onPress: () => void;
  accessibilityLabel?: string;
}

/** Large tappable option row used throughout onboarding and filters. */
export function SelectorCard({
  title,
  description,
  icon,
  selected,
  onPress,
  accessibilityLabel,
}: SelectorCardProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={({ pressed }) => [
        {
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.md,
          minHeight: 64,
          padding: spacing.md,
          borderRadius: radius.lg,
          backgroundColor: selected ? colors.surfaceElevated : colors.surface,
          borderWidth: selected ? 1.5 : 1,
          borderColor: selected ? colors.primary : colors.border,
          opacity: pressed ? 0.85 : 1,
        },
      ]}
    >
      <View
        style={{
          width: 44,
          height: 44,
          borderRadius: radius.md,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: selected ? colors.primary : colors.surfaceElevated,
        }}
      >
        {icon}
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <ZText variant="subheading">{title}</ZText>
        {description ? (
          <ZText variant="caption" muted>
            {description}
          </ZText>
        ) : null}
      </View>
      <View
        style={{
          width: 24,
          height: 24,
          borderRadius: radius.pill,
          borderWidth: 1.5,
          borderColor: selected ? colors.primary : colors.borderStrong,
          backgroundColor: selected ? colors.primary : 'transparent',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {selected ? <Check size={14} color={colors.onPrimary} strokeWidth={3} /> : null}
      </View>
    </Pressable>
  );
}

interface ChipProps {
  label: string;
  selected: boolean;
  onPress: () => void;
}

export function Chip({ label, selected, onPress }: ChipProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 44,
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.sm,
        borderRadius: radius.pill,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: selected ? colors.primary : colors.surfaceElevated,
        borderWidth: 1,
        borderColor: selected ? colors.primary : colors.borderStrong,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <ZText
        variant="label"
        color={selected ? colors.onPrimary : colors.text}
        style={{ fontSize: 14, lineHeight: 18 }}
      >
        {label}
      </ZText>
    </Pressable>
  );
}
