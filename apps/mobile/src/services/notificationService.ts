/* eslint-disable @typescript-eslint/no-require-imports -- expo-notifications is loaded lazily inside registerPushToken: its native module is unavailable in Expo Go and Jest, and a top-level import would crash those environments. */
import Constants from 'expo-constants';
import { Platform } from 'react-native';

import { BACKEND_NOT_CONFIGURED_MESSAGE, isSupabaseConfigured } from '@/constants/config';
import type { AppNotification, NotificationPayload } from '@/features/notifications/notificationCopy';

import { getSupabaseClient } from './supabase';

function requireClient() {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error(BACKEND_NOT_CONFIGURED_MESSAGE);
  return supabase;
}

export function readableNotificationError(error: unknown, fallback: string): string {
  const message = error instanceof Error ? error.message : '';
  if (message.includes(BACKEND_NOT_CONFIGURED_MESSAGE)) return BACKEND_NOT_CONFIGURED_MESSAGE;
  return fallback;
}

interface NotificationRow {
  id: string;
  user_id: string;
  type: string;
  payload: NotificationPayload | null;
  is_read: boolean;
  created_at: string;
}

function toNotification(row: NotificationRow): AppNotification {
  return {
    id: row.id,
    userId: row.user_id,
    type: row.type,
    payload: row.payload ?? {},
    isRead: row.is_read,
    createdAt: row.created_at,
  };
}

export async function fetchNotifications(
  userId: string,
  limit = 50,
): Promise<AppNotification[]> {
  if (!isSupabaseConfigured) return [];
  const supabase = requireClient();
  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  return ((data ?? []) as unknown as NotificationRow[]).map(toNotification);
}

export async function fetchUnreadNotificationCount(userId: string): Promise<number> {
  if (!isSupabaseConfigured) return 0;
  const supabase = requireClient();
  const { count, error } = await supabase
    .from('notifications')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('is_read', false);
  if (error) throw new Error(error.message);
  return count ?? 0;
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  const supabase = requireClient();
  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('id', notificationId);
  if (error) throw new Error(error.message);
}

export async function markAllNotificationsRead(userId: string): Promise<void> {
  const supabase = requireClient();
  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('user_id', userId)
    .eq('is_read', false);
  if (error) throw new Error(error.message);
}

// --- Push registration (device/dev-build only) ------------------------------------

export type PushRegistrationStatus =
  | 'registered'
  | 'denied'
  | 'unavailable'
  | 'not_configured';

/**
 * Android notification channel every remote push is sent on. The channel
 * must exist on-device before the server references it by id (Android
 * drops pushes addressed to a missing channel), so registration creates
 * it here and `supabase/functions/send-push` sends with the same id.
 */
export const PUSH_ANDROID_CHANNEL_ID = 'zonest-default';

/**
 * Registers this device for Expo push. Honest outcomes only:
 * - Expo Go (`appOwnership === 'expo'`) cannot receive push → 'unavailable'.
 * - Permission denied → 'denied'.
 * - No token/project → 'unavailable'.
 * - Backend unconfigured → 'not_configured'.
 * Sending push requires a server (Edge Function + FCM/APNs creds) —
 * see docs/PRODUCTION.md. Registration alone never implies delivery.
 */
export async function registerPushToken(userId: string): Promise<PushRegistrationStatus> {
  if (!isSupabaseConfigured) return 'not_configured';
  if (Constants.appOwnership === 'expo') return 'unavailable';
  try {
    const Notifications = require('expo-notifications') as typeof import('expo-notifications');
    let permission = await Notifications.getPermissionsAsync();
    if (permission.status !== 'granted') {
      permission = await Notifications.requestPermissionsAsync();
    }
    if (permission.status !== 'granted') return 'denied';
    const projectId =
      (Constants.expoConfig?.extra?.eas?.projectId as string | undefined) ?? undefined;
    const tokenResponse = await Notifications.getExpoPushTokenAsync(
      projectId ? { projectId } : undefined,
    );
    const token = tokenResponse?.data;
    if (!token) return 'unavailable';
    const supabase = requireClient();
    const { error } = await supabase.from('push_tokens').upsert(
      {
        user_id: userId,
        token,
        platform: Platform.OS === 'ios' ? 'ios' : 'android',
      },
      { onConflict: 'token' },
    );
    if (error) throw new Error(error.message);
    return 'registered';
  } catch {
    return 'unavailable';
  }
}
