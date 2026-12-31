import {
  Manrope_400Regular as Manrope_400,
  Manrope_500Medium as Manrope_500,
  Manrope_600SemiBold as Manrope_600,
  Manrope_700Bold as Manrope_700,
  Manrope_800ExtraBold as Manrope_800,
} from '@expo-google-fonts/manrope';
import {
  SpaceGrotesk_500Medium as SpaceGrotesk_500,
  SpaceGrotesk_700Bold as SpaceGrotesk_700,
} from '@expo-google-fonts/space-grotesk';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { router, Stack, usePathname, useSegments, type Href } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { ShieldAlert } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { LogoMark } from '@/components/brand/Logo';
import { ZText } from '@/components/ui/ZText';
import { getRouteDecision } from '@/features/auth/authRedirect';
import { useAuthStore } from '@/features/auth/authStore';
import { SignOutButton } from '@/features/profile/SignOutButton';
import { useProfileQuery } from '@/features/profile/useProfileQueries';
import { usePushNavigation } from '@/features/notifications/usePushNavigation';
import { ThemeProvider, useTheme } from '@/theme/ThemeContext';
import { trackEvent } from '@/services/analyticsService';
import { radius, spacing, typography } from '@/theme/tokens';
import { DEMO_MODE_ENABLED } from '@/demo/demoConfig';

void SplashScreen.preventAutoHideAsync().catch(() => undefined);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
    },
  },
});

/**
 * Root navigation gate. Flow: restore session -> load profile ->
 * welcome (signed out) | onboarding (signed in, incomplete) | tabs.
 * The loading state is rendered instead of the stack only while that
 * decision is genuinely unknown; a profile-load failure surfaces a
 * retry state rather than spinning forever.
 */
function RootGate({ fontsReady }: { fontsReady: boolean }) {
  const { colors } = useTheme();
  const initialize = useAuthStore((state) => state.initialize);
  const authLoading = useAuthStore((state) => state.isLoading);
  const authInitializationError = useAuthStore((state) => state.initializationError);
  const session = useAuthStore((state) => state.session);
  const user = useAuthStore((state) => state.user);
  const segments = useSegments();
  const pathname = usePathname();

  const profileQuery = useProfileQuery(user?.id);

  usePushNavigation();

  useEffect(() => {
    void initialize();
  }, [initialize]);

  useEffect(() => {
    if (fontsReady && !authLoading) {
      void SplashScreen.hideAsync().catch(() => undefined);
    }
  }, [fontsReady, authLoading]);

  const hasSession = Boolean(session);
  const decision = getRouteDecision({
    isLoading: authLoading || (hasSession && profileQuery.isPending),
    hasSession,
    // A successful "no profile row" result means setup is incomplete,
    // not that the app should wait forever. Onboarding completion creates it.
    onboardingCompleted: profileQuery.data?.onboarding_completed_at != null,
  });

  useEffect(() => {
    if (decision === 'loading') return;
    const first = segments[0];
    const inAuth = first === '(auth)';
    const inOnboarding = first === '(onboarding)';
    const publicDemoRoute =
      DEMO_MODE_ENABLED &&
      (
        ['/home', '/discover', '/roommates', '/groups', '/profile', '/saved'].includes(pathname) ||
        /^\/property\/demo-property-\d+$/.test(pathname) ||
        /^\/roommate\/demo-roommate-\d+$/.test(pathname) ||
        /^\/group\/demo-group-\d+$/.test(pathname)
      );
    // Password-recovery / email-confirmation deep links own their
    // navigation while they run, even though a session may exist.
    const routeSegments = segments as string[];
    const isLinkFlow =
      routeSegments.includes('reset-password') || routeSegments.includes('callback');
    if (isLinkFlow) return;

    let target: string | null = null;
    if (decision === 'welcome' && !inAuth && !publicDemoRoute && pathname !== '/') target = '/';
    else if (decision === 'onboarding' && !inOnboarding) target = '/onboarding';
    else if (decision === 'tabs' && (inAuth || inOnboarding || pathname === '/')) target = '/home';

    if (target) router.replace(target as Href);
  }, [decision, pathname, segments]);

  if (authInitializationError && !authLoading) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: colors.background,
          padding: spacing.lg,
          justifyContent: 'center',
          gap: spacing.lg,
        }}
      >
        <ZText variant="heading" align="center">
          We couldn’t restore your session
        </ZText>
        <ZText variant="body" muted align="center">
          {authInitializationError}
        </ZText>
        <Pressable
          accessibilityLabel="Retry restoring your session"
          accessibilityRole="button"
          onPress={() => void initialize()}
          style={{
            alignSelf: 'center',
            borderRadius: radius.pill,
            borderWidth: 1,
            borderColor: colors.borderStrong,
            paddingHorizontal: spacing.lg,
            paddingVertical: spacing.md,
          }}
        >
          <ZText variant="label" color={colors.primary}>
            Retry
          </ZText>
        </Pressable>
      </View>
    );
  }

  if (hasSession && profileQuery.isError && !(segments as string[]).includes('reset-password')) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: colors.background,
          padding: spacing.lg,
          justifyContent: 'center',
          gap: spacing.lg,
        }}
      >
        <ZText variant="heading" align="center">
          We couldn’t load your profile
        </ZText>
        <ZText variant="body" muted align="center">
          Your session is safe, but your profile didn’t load. Check your
          connection and try again.
        </ZText>
        <View
          style={{
            height: 1,
            backgroundColor: colors.border,
          }}
        />
        <SignOutButton />
        <Pressable
          accessibilityLabel="Retry loading profile"
          accessibilityRole="button"
          hitSlop={12}
          onPress={() => void profileQuery.refetch()}
          style={{ alignSelf: 'center' }}
        >
          <ZText variant="label" color={colors.primary} align="center">
            Retry
          </ZText>
        </Pressable>
      </View>
    );
  }

  if (profileQuery.data?.suspended_at) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: colors.background,
          padding: spacing.lg,
          justifyContent: 'center',
          gap: spacing.lg,
        }}
      >
        <ShieldAlert size={40} color={colors.warning} style={{ alignSelf: 'center' }} />
        <ZText variant="heading" align="center">
          Account suspended
        </ZText>
        <ZText variant="body" muted align="center">
          This account was suspended by the ZONEST trust &amp; safety team, so it can’t be used
          right now. If you believe this is a mistake, contact support from a new account or
          email — we’ll review your case.
        </ZText>
        <SignOutButton />
      </View>
    );
  }

  if (decision === 'loading') {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: colors.background,
          alignItems: 'center',
          justifyContent: 'center',
          gap: spacing.lg,
        }}
      >
        <LogoMark size={72} />
        <ActivityIndicator color={colors.primary} accessibilityLabel="Loading ZONEST" />
        <ZText variant="bodyMedium" muted>
          Preparing your space…
        </ZText>
      </View>
    );
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="(auth)" options={{ animation: 'fade' }} />
      <Stack.Screen name="(onboarding)" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
      <Stack.Screen name="settings" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="notifications" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="saved" options={{ animation: 'slide_from_right' }} />
    </Stack>
  );
}

export default function RootLayout() {
  const [loaded, error] = useFonts({
    SpaceGrotesk_500,
    SpaceGrotesk_700,
    Manrope_400,
    Manrope_500,
    Manrope_600,
    Manrope_700,
    Manrope_800,
  });

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider>
          <QueryClientProvider client={queryClient}>
            <RootGate fontsReady={loaded || Boolean(error)} />
          </QueryClientProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}


/**
 * Global crash screen (Phase 5). Deliberately self-contained: plain
 * RN primitives + static tokens + literal brand colors, because a
 * broken theme/provider subtree must not break the crash screen
 * itself. "Send crash report" records an `app_error` analytics event
 * (message only, no personal data beyond the signed-in user id when
 * a session exists in the store).
 */
export function ErrorBoundary({ error, retry }: { error: Error; retry: () => void }) {
  const [reported, setReported] = useState(false);
  const userId = useAuthStore((state) => state.user?.id ?? null);
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: '#070B14',
        padding: spacing.lg,
        justifyContent: 'center',
        gap: spacing.lg,
      }}
    >
      <Text
        style={[typography.heading, { color: '#F8FAFC', textAlign: 'center' }]}
        accessibilityRole="header"
      >
        Something went wrong
      </Text>
      <Text
        style={[typography.body, { color: '#94A3B8', textAlign: 'center' }]}
      >
        The app hit an unexpected error. Your data is safe — try again, and if it keeps
        happening, send us the crash report below.
      </Text>
      <Text
        style={[typography.caption, { color: '#64748B', textAlign: 'center' }]}
        numberOfLines={3}
      >
        {error.message}
      </Text>
      <Pressable
        accessibilityLabel="Try again"
        accessibilityRole="button"
        onPress={retry}
        style={{
          backgroundColor: '#22D3EE',
          borderRadius: radius.pill,
          paddingVertical: spacing.md,
          alignItems: 'center',
        }}
      >
        <Text style={[typography.button, { color: '#04141A' }]}>Try again</Text>
      </Pressable>
      <Pressable
        accessibilityLabel="Send crash report"
        accessibilityRole="button"
        disabled={reported}
        onPress={() => {
          trackEvent('app_error', userId, { message: error.message.slice(0, 300) });
          setReported(true);
        }}
        style={{
          borderRadius: radius.pill,
          paddingVertical: spacing.md,
          alignItems: 'center',
          borderWidth: 1,
          borderColor: '#1E293B',
          opacity: reported ? 0.5 : 1,
        }}
      >
        <Text style={[typography.button, { color: '#E2E8F0' }]}>
          {reported ? 'Report sent — thank you' : 'Send crash report'}
        </Text>
      </Pressable>
    </View>
  );
}
