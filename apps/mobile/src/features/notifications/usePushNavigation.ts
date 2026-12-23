/* eslint-disable @typescript-eslint/no-require-imports -- expo-notifications is loaded lazily in the effect: its native module is unavailable in Expo Go and Jest, and a top-level import would crash those environments (same pattern as notificationService.registerPushToken). */
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useEffect } from 'react';

import { notificationRouteFromPushData } from './notificationCopy';

/**
 * Navigates when the user taps a remote push notification.
 *
 * The tap payload (`notification.request.content.data`) is routed through
 * the same tested mapping as the in-app inbox
 * (`notificationRouteFromPushData`), so a push tap and an inbox-row tap
 * land on the same screen. Unknown/malformed payloads navigate nowhere.
 *
 * Failure is always silent: remote push does not exist in Expo Go, the
 * module may be absent, and a broken push listener must never crash the
 * app shell. Registration itself lives in
 * `notificationService.registerPushToken`.
 */
export function usePushNavigation(): void {
  useEffect(() => {
    if (Constants.appOwnership === 'expo') return;
    let subscription: { remove: () => void } | undefined;
    try {
      const Notifications = require('expo-notifications') as typeof import('expo-notifications');
      subscription = Notifications.addNotificationResponseReceivedListener((response) => {
        const data = response.notification.request.content.data as
          | Record<string, unknown>
          | undefined;
        const route = notificationRouteFromPushData(data);
        if (route) router.push(route);
      });
    } catch {
      return;
    }
    return () => subscription?.remove();
  }, []);
}
