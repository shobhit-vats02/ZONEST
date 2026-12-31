import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  useWindowDimensions,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { ArrowLeft } from 'lucide-react-native';

import { useTheme } from '@/theme/ThemeContext';
import { MIN_TOUCH_TARGET, radius, spacing } from '@/theme/tokens';

import { ZText } from './ZText';
import { AtmosphericBackground } from './AtmosphericBackground';

interface ScreenProps {
  children: ReactNode;
  edges?: Edge[];
  scrollable?: boolean;
  /** Extra bottom padding (e.g. to clear the floating tab bar). */
  extraBottomPadding?: number;
  contentStyle?: StyleProp<ViewStyle>;
  keyboardShouldPersistTaps?: 'handled' | 'always' | 'never';
}

/**
 * Safe-area + keyboard-aware page scaffold. Every screen goes through
 * this so notches, gesture bars and the mandated tab-bar inset are
 * handled in exactly one place.
 */
export function Screen({
  children,
  edges = ['top', 'left', 'right', 'bottom'],
  scrollable = true,
  extraBottomPadding = 0,
  contentStyle,
  keyboardShouldPersistTaps = 'handled',
}: ScreenProps) {
  const { width } = useWindowDimensions();
  const horizontalGutter = width >= 900 ? spacing.xl : width >= 600 ? spacing.lg : spacing.md;
  return (
    <AtmosphericBackground>
      <SafeAreaView
        edges={edges}
        style={{ flex: 1, backgroundColor: 'transparent' }}
      >
        <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        {scrollable ? (
          <ScrollView
            keyboardShouldPersistTaps={keyboardShouldPersistTaps}
            contentContainerStyle={[
              {
                width: '100%',
                maxWidth: 1180,
                alignSelf: 'center',
                paddingHorizontal: horizontalGutter,
                paddingTop: spacing.md,
                paddingBottom: spacing.xl + extraBottomPadding,
                gap: spacing.lg,
                flexGrow: 1,
              },
              contentStyle,
            ]}
            showsVerticalScrollIndicator={false}
          >
            {children}
          </ScrollView>
        ) : (
          <View
            style={[
              {
                flex: 1,
                width: '100%',
                maxWidth: 1180,
                alignSelf: 'center',
                paddingHorizontal: horizontalGutter,
                paddingTop: spacing.md,
                paddingBottom: spacing.xl + extraBottomPadding,
                gap: spacing.lg,
              },
              contentStyle,
            ]}
          >
            {children}
          </View>
        )}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </AtmosphericBackground>
  );
}

interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  right?: ReactNode;
}

/** Consistent page header with an optional native-feel back button. */
export function ScreenHeader({ title, subtitle, onBack, right }: ScreenHeaderProps) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md }}>
      {onBack ? (
        <Pressable
          accessibilityLabel="Go back"
          accessibilityRole="button"
          onPress={onBack}
          style={({ pressed }) => ({
            width: MIN_TOUCH_TARGET,
            height: MIN_TOUCH_TARGET,
            borderRadius: radius.pill,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: colors.surfaceElevated,
            borderWidth: 1,
            borderColor: colors.border,
            opacity: pressed ? 0.8 : 1,
          })}
        >
          <ArrowLeft size={20} color={colors.text} />
        </Pressable>
      ) : null}
      <View style={{ flex: 1, gap: 4, paddingTop: onBack ? spacing.sm : 0 }}>
        <ZText variant="heading">{title}</ZText>
        {subtitle ? (
          <ZText variant="bodyMedium" muted>
            {subtitle}
          </ZText>
        ) : null}
      </View>
      {right}
    </View>
  );
}
