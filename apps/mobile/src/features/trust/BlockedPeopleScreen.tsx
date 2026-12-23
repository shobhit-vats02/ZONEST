import { router } from 'expo-router';
import { ServerOff, ShieldCheck } from 'lucide-react-native';
import { Alert, View } from 'react-native';

import { Avatar } from '@/components/shared/Avatar';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState, Skeleton } from '@/components/ui/Controls';
import { Screen, ScreenHeader } from '@/components/ui/Screen';
import { ZText } from '@/components/ui/ZText';
import { isSupabaseConfigured } from '@/constants/config';
import { useAuthStore } from '@/features/auth/authStore';
import { spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeContext';

import { useTrustActions } from './useTrustActions';
import { useMyBlocks } from './useTrustQueries';

function formatDate(iso: string): string {
  const parsed = new Date(iso);
  return Number.isNaN(parsed.getTime())
    ? ''
    : parsed.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

/** People you've blocked (Phase 5). Blocking severs connections and
 * stops new requests/messages/invites in both directions (RLS). */
export function BlockedPeopleScreen() {
  const { colors } = useTheme();
  const user = useAuthStore((state) => state.user);
  const userId = user?.id ?? null;
  const blocksQuery = useMyBlocks(userId);
  const actions = useTrustActions(userId);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/settings'));

  if (!isSupabaseConfigured) {
    return (
      <Screen>
        <ScreenHeader title="Blocked people" onBack={back} />
        <EmptyState
          icon={<ServerOff size={28} color={colors.primary} />}
          title="Backend not configured"
          message="Blocks need the ZONEST backend. Add your Supabase project keys to .env (see docs/SETUP_SUPABASE.md), then restart the app."
        />
      </Screen>
    );
  }

  if (!userId) {
    return (
      <Screen>
        <ScreenHeader title="Blocked people" onBack={back} />
        <EmptyState
          icon={<ShieldCheck size={28} color={colors.primary} />}
          title="Sign in to manage blocks"
          message="Blocked people can’t message you, connect with you, or invite you to groups."
          action={<Button title="Go to sign in" onPress={() => router.replace('/(auth)/login')} />}
        />
      </Screen>
    );
  }

  const blocks = blocksQuery.data ?? [];

  const confirmUnblock = (blockedId: string, name: string) => {
    Alert.alert(`Unblock ${name}?`, 'They’ll be able to connect and message you again if you accept.', [
      { text: 'Keep blocked', style: 'cancel' },
      {
        text: 'Unblock',
        style: 'destructive',
        onPress: () => actions.unblock(blockedId),
      },
    ]);
  };

  return (
    <Screen>
      <ScreenHeader title="Blocked people" onBack={back} />
      <View style={{ gap: spacing.md, paddingBottom: spacing.xl }}>
        <ZText variant="bodyMedium" muted>
          Blocked people can’t send you connection requests or messages, and any existing
          connection is removed. They aren’t notified.
        </ZText>

        {actions.error ? (
          <Card>
            <View style={{ gap: spacing.sm }}>
              <ZText variant="bodyMedium" color={colors.error}>
                {actions.error}
              </ZText>
              <Button title="Dismiss" variant="ghost" onPress={actions.clearError} />
            </View>
          </Card>
        ) : null}

        {blocksQuery.isPending ? (
          <>
            <Skeleton height={72} />
            <Skeleton height={72} />
          </>
        ) : blocksQuery.isError ? (
          <EmptyState
            icon={<ServerOff size={28} color={colors.error} />}
            title="Couldn’t load blocked people"
            message="Check your connection and try again."
            action={<Button title="Retry" onPress={() => void blocksQuery.refetch()} />}
          />
        ) : blocks.length === 0 ? (
          <EmptyState
            icon={<ShieldCheck size={28} color={colors.success} />}
            title="No one blocked"
            message="If someone bothers you in chat or discovery, block them from their profile or chat menu."
          />
        ) : (
          blocks.map((block) => {
            const name = block.displayName ?? 'ZONEST member';
            return (
              <Card key={block.blockedId}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
                  <Avatar uri={block.avatarUrl} name={block.displayName} size={44} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <ZText variant="bodyMedium" numberOfLines={1}>
                      {name}
                    </ZText>
                    <ZText variant="caption" muted>
                      Blocked {formatDate(block.createdAt)}
                    </ZText>
                  </View>
                  <Button
                    title={actions.isBusy(block.blockedId) ? 'Unblocking…' : 'Unblock'}
                    variant="ghost"
                    onPress={() => confirmUnblock(block.blockedId, name)}
                    loading={actions.isBusy(block.blockedId)}
                    disabled={actions.isBusy(block.blockedId)}
                    accessibilityLabel={`Unblock ${name}`}
                  />
                </View>
              </Card>
            );
          })
        )}
      </View>
    </Screen>
  );
}
