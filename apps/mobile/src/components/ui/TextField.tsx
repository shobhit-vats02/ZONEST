import { useState, type ReactNode } from 'react';
import {
  Platform,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';

import { useTheme } from '@/theme/ThemeContext';
import { fontFamily, radius, spacing } from '@/theme/tokens';

import { ZText } from './ZText';

interface TextFieldProps extends Omit<TextInputProps, 'style'> {
  label: string;
  error?: string | null;
  hint?: string;
  leadingIcon?: ReactNode;
  trailing?: ReactNode;
  containerStyle?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

/** Labelled input with focus/error states and a >=48pt hit area. */
export function TextField({
  label,
  error,
  hint,
  leadingIcon,
  trailing,
  containerStyle,
  accessibilityLabel,
  onFocus,
  onBlur,
  placeholderTextColor,
  editable = true,
  ...rest
}: TextFieldProps) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  const borderColor = error
    ? colors.error
    : focused
      ? colors.primary
      : colors.borderStrong;
  const webBlurStyle =
    Platform.OS === 'web'
      ? ({
          backdropFilter: 'blur(18px) saturate(135%)',
          WebkitBackdropFilter: 'blur(18px) saturate(135%)',
        } as ViewStyle)
      : undefined;

  return (
    <View style={[{ gap: spacing.sm }, containerStyle]}>
      <ZText variant="label" accessibilityLabel={accessibilityLabel ? `${label} label` : undefined}>
        {label}
      </ZText>
      <View
        style={[
          {
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.sm,
            minHeight: 56,
            paddingHorizontal: spacing.md,
            borderRadius: radius.md,
            backgroundColor: `${colors.surfaceElevated}D9`,
            borderWidth: focused || error ? 1.5 : 1,
            borderColor,
            opacity: editable ? 1 : 0.55,
            shadowColor: focused ? colors.primary : 'transparent',
            shadowOpacity: focused ? 0.12 : 0,
            shadowRadius: 16,
            shadowOffset: { width: 0, height: 0 },
          },
          webBlurStyle,
        ]}
      >
        {leadingIcon}
        <TextInput
          {...rest}
          accessibilityLabel={accessibilityLabel ?? label}
          accessibilityState={{ disabled: !editable }}
          editable={editable}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          placeholderTextColor={placeholderTextColor ?? colors.textFaint}
          selectionColor={colors.tint}
          style={{
            flex: 1,
            color: colors.text,
            fontFamily: fontFamily.body,
            fontSize: 16,
            lineHeight: 22,
            paddingVertical: spacing.sm,
          }}
        />
        {trailing}
      </View>
      {error ? (
        <ZText variant="caption" color={colors.error} accessibilityLiveRegion="polite">
          {error}
        </ZText>
      ) : hint ? (
        <ZText variant="caption" faint>
          {hint}
        </ZText>
      ) : null}
    </View>
  );
}
