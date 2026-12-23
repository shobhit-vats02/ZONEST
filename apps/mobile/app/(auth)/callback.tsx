import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Screen } from '@/components/ui/Screen';
import { ZText } from '@/components/ui/ZText';
import { parseAuthRedirectUrl } from '@/features/auth/authRedirect';
import { getSupabaseClient } from '@/services/supabase';
import { spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeContext';

/**
 * Handles Supabase email-confirmation and password-recovery deep links
 * (`zonest://callback#access_token=...`). Tokens are exchanged for a
 * real session via auth.setSession — nothing is trusted from the URL
 * beyond passing those tokens to Supabase itself.
 */
export default function AuthCallbackScreen() {
  const { colors } = useTheme();
  const url = Linking.useURL();
  const [error, setError] = useState<string | null>(null);
  const handledUrlRef = useRef<string | null>(null);

  const tokens = url ? parseAuthRedirectUrl(url) : null;
  const supabase = getSupabaseClient();
  const linkError =
    url && (!tokens || !supabase)
      ? 'This link is incomplete or the backend is not configured. Please request a new email link and try again.'
      : null;
  const displayError = error ?? linkError;

  useEffect(() => {
    if (!url || !tokens || !supabase) return;
    if (handledUrlRef.current === url) return;
    handledUrlRef.current = url;

    void supabase.auth
      .setSession({
        access_token: tokens.accessToken,
        refresh_token: tokens.refreshToken,
      })
      .then(({ error: sessionError }) => {
        if (sessionError) {
          setError('This link has expired or was already used. Request a new one to continue.');
          return;
        }
        if (tokens.type === 'recovery') {
          router.replace('/reset-password');
        } else {
          router.replace('/');
        }
      });
  }, [url, tokens, supabase]);

  return (
    <Screen>
      <View style={{ alignItems: 'center', gap: spacing.lg, paddingTop: spacing.xl }}>
        {displayError ? (
          <>
            <ZText variant="heading" align="center">
              Link problem
            </ZText>
            <ZText variant="body" muted align="center">
              {displayError}
            </ZText>
            <Button
              title="Go to sign in"
              onPress={() => router.replace('/login')}
              style={{ alignSelf: 'stretch' }}
            />
          </>
        ) : (
          <>
            <ActivityIndicator size="large" color={colors.primary} accessibilityLabel="Signing you in" />
            <ZText variant="body" muted align="center">
              Signing you in securely…
            </ZText>
          </>
        )}
      </View>
    </Screen>
  );
}
