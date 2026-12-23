import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { isSupabaseConfigured } from '@/constants/config';
import {
  fetchNotifications,
  fetchUnreadNotificationCount,
  markAllNotificationsRead,
  markNotificationRead,
  readableNotificationError,
} from '@/services/notificationService';

export function useNotifications(userId: string | null | undefined) {
  return useQuery({
    queryKey: ['notifications', userId],
    queryFn: () => fetchNotifications(userId as string),
    enabled: Boolean(userId) && isSupabaseConfigured,
    refetchInterval: 30000,
  });
}

/**
 * Unread badge count for the dashboard bell. Polls every 30s while
 * mounted (push delivery is server-side; the inbox is the source of
 * truth and this keeps the badge honest without a realtime channel).
 */
export function useUnreadNotificationCount(userId: string | null | undefined) {
  return useQuery({
    queryKey: ['notifications-unread', userId],
    queryFn: () => fetchUnreadNotificationCount(userId as string),
    enabled: Boolean(userId) && isSupabaseConfigured,
    refetchInterval: 30000,
  });
}

export function useNotificationActions(userId: string | null) {
  const queryClient = useQueryClient();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['notifications', userId] });
    void queryClient.invalidateQueries({ queryKey: ['notifications-unread', userId] });
  };

  const onError = (fallback: string) => (err: unknown) => {
    setBusyId(null);
    setError(readableNotificationError(err, fallback));
  };

  const onDone = () => {
    setBusyId(null);
    invalidate();
  };

  const readMutation = useMutation({
    mutationFn: (notificationId: string) => markNotificationRead(notificationId),
    onSuccess: onDone,
    onError: onError('Couldn’t mark that as read.'),
  });

  const readAllMutation = useMutation({
    mutationFn: () => markAllNotificationsRead(userId as string),
    onSuccess: onDone,
    onError: onError('Couldn’t mark all as read.'),
  });

  return {
    busyId,
    error,
    clearError: () => setError(null),
    isBusy: (targetId: string) => busyId === targetId,
    markRead: (notificationId: string) => {
      setError(null);
      setBusyId(notificationId);
      readMutation.mutate(notificationId);
    },
    markAllRead: () => {
      if (!userId) return;
      setError(null);
      setBusyId('all');
      readAllMutation.mutate();
    },
  };
}
