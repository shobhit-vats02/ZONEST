import type { ReactNode } from 'react';
import { Text, type StyleProp, type TextStyle } from 'react-native';

import { useTheme } from '@/theme/ThemeContext';
import { typography } from '@/theme/tokens';

type Variant = keyof typeof typography;

interface ZTextProps {
  children: ReactNode;
  variant?: Variant;
  /** Explicit colour override; defaults to theme text (or muted for caption). */
  color?: string;
  muted?: boolean;
  faint?: boolean;
  align?: 'left' | 'center' | 'right';
  numberOfLines?: number;
  style?: StyleProp<TextStyle>;
  accessibilityLabel?: string;
  accessibilityLiveRegion?: 'none' | 'polite' | 'assertive';
}

/** Typed typography primitive. All copy in ZONEST goes through this. */
export function ZText({
  children,
  variant = 'body',
  color,
  muted,
  faint,
  align,
  numberOfLines,
  style,
  accessibilityLabel,
  accessibilityLiveRegion,
}: ZTextProps) {
  const { colors } = useTheme();
  const resolvedColor =
    color ?? (faint ? colors.textFaint : muted ? colors.textMuted : colors.text);
  return (
    <Text
      accessibilityLabel={accessibilityLabel}
      accessibilityLiveRegion={accessibilityLiveRegion}
      numberOfLines={numberOfLines}
      style={[
        typography[variant],
        { color: resolvedColor, textAlign: align },
        style,
      ]}
    >
      {children}
    </Text>
  );
}
