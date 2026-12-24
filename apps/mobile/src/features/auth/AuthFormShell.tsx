import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Logo } from '@/components/brand/Logo';
import { Screen, ScreenHeader } from '@/components/ui/Screen';
import { ZText } from '@/components/ui/ZText';
import { BACKEND_NOT_CONFIGURED_MESSAGE } from '@/constants/config';
import { useAuthStore } from '@/features/auth/authStore';
import { radius, spacing } from '@/theme/tokens';
import { Card } from '@/components/ui/Card';
import { useTheme } from '@/theme/ThemeContext';

/**
 * Shared chrome for auth screens: back header, logo lockup, and — when no
 * Supabase project is wired yet — an unmissable notice instead of any
 * simulated sign-in behaviour. Forms disable submit in that state.
 */
export function AuthFormShell({
  title,
  subtitle,
  onBack,
  children,
}: {
  title: string;
  subtitle: string;
  onBack?: () => void;
  children: ReactNode;
}) {
  const isConfigured = useAuthStore((state) => state.isConfigured);
  const { colors } = useTheme();
  return (
    <Screen>
      <View
        style={{
          padding: spacing.lg,
          borderRadius: radius.xl,
          backgroundColor: colors.surface,
          borderWidth: 1,
          borderColor: colors.border,
          gap: spacing.lg,
        }}
      >
        <ScreenHeader title={title} subtitle={subtitle} onBack={onBack} />
        <View style={{ alignSelf: 'flex-start' }}>
          <Logo markSize={40} />
        </View>
        {!isConfigured ? (
          <Card padded>
            <ZText variant="label" color="#F59E0B">
              Backend not configured yet
            </ZText>
            <ZText variant="bodyMedium" muted style={{ marginTop: spacing.xs }}>
              {BACKEND_NOT_CONFIGURED_MESSAGE}
            </ZText>
          </Card>
        ) : null}
        {children}
      </View>
    </Screen>
  );
}
