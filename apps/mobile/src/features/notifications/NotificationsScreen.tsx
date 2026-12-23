import { router } from 'expo-router';
import { BellOff, ServerOff } from 'lucide-react-native';
import { View } from 'react-native';

import { NotificationRow } from '@/components/notifications/NotificationRow';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState, Skeleton } from '@/components/ui/Controls';
import { Screen, ScreenHeader } from '@/components/ui/Screen';
import { ZText } from '@/components/ui/ZText';
import { isSupabaseConfigured } from '@/constants/config';
import { useAuthStore } from '@/features/auth/authStore';
import { spacing } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeContext';

import { notificationRoute } from './notificationCopy';
import { useNotificationActions, useNotifications } from './useNotificationQueries';

/**
 * Notifications inbox (Phase 5). Rows are written by database
 * triggers; this screen renders copy via the pure mapping and
 * deep-links on tap. Push delivery is server-side (PRODUCTION.md);
 * the inbox is always the source of truth.
 */
export function NotificationsScreen() {
  const { colors } = useTheme();
  const user = useAuthStore((state) => state.user);
  const userId = user?.id ?? null;
  const notificationsQuery = useNotifications(userId);
  const actions = useNotificationActions(userId);

  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

  if (!isSupabaseConfigured) {
    return (
      <Screen>
        <ScreenHeader title="Notifications" onBack={back} />
        <EmptyState
          icon={<ServerOff size={28} color={colors.primary} />}
          title="Backend not configured"
          message="Notifications need the ZONEST backend. Add your Supabase project keys to .env (see docs/SETUP_SUPABASE.md), then restart the app."
        />
      </Screen>
    );
  }

  if (!userId) {
    return (
      <Screen>
        <ScreenHeader title="Notifications" onBack={back} />
        <EmptyState
          icon={<BellOff size={28} color={colors.primary} />}
          title="Sign in to see notifications"
          message="Requests, messages, enquiries and visit updates will appear here."
          action={<Button title="Go to sign in" onPress={() => router.replace('/(auth)/login')} />}
        />
      </Screen>
    );
  }

  const notifications = notificationsQuery.data ?? [];
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <Screen>
      <ScreenHeader
        title="Notifications"
        subtitle={unreadCount > 0 ? `${unreadCount} unread` : undefined}
        onBack={back}
        right={
          unreadCount > 0 ? (
            <Button
              title="Mark all read"
              variant="ghost"
              onPress={actions.markAllRead}
              loading={actions.isBusy('all')}
              disabled={actions.isBusy('all')}
              accessibilityLabel="Mark all notifications as read"
            />
          ) : undefined
        }
      />

      <View style={{ gap: spacing.md, paddingBottom: spacing.xl }}>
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

        {notificationsQuery.isPending ? (
          <>
            <Skeleton height={84} />
            <Skeleton height={84} />
            <Skeleton height={84} />
          </>
        ) : notificationsQuery.isError ? (
          <EmptyState
            icon={<ServerOff size={28} color={colors.error} />}
            title="Couldn’t load notifications"
            message="Check your connection and try again."
            action={
              <Button title="Retry" onPress={() => void notificationsQuery.refetch()} />
            }
          />
        ) : notifications.length === 0 ? (
          <EmptyState
            icon={<BellOff size={28} color={colors.primary} />}
            title="All caught up"
            message="Connection requests, messages, enquiries, visit updates and group activity will appear here."
          />
        ) : (
          notifications.map((notification) => (
            <NotificationRow
              key={notification.id}
              notification={notification}
              onPress={() => {
                if (!notification.isRead) actions.markRead(notification.id);
                const route = notificationRoute(notification);
                if (route) router.push(route);
              }}
            />
          ))
        )}
      </View>
    </Screen>
  );
}
