import { isSupabaseConfigured } from '@/constants/config';

import { getSupabaseClient } from './supabase';

/**
 * First-party product analytics (Phase 5). Fire-and-forget by design:
 * events are buffered into the `analytics_events` table when the
 * backend is configured, and silently dropped otherwise — analytics
 * must never break or block a user action. No third-party SDK, no
 * advertising identifiers.
 */
export const ANALYTICS_EVENTS = [
  'onboarding_completed',
  'listing_published',
  'connection_accepted',
  'group_created',
  'visit_booked',
  'report_submitted',
  'verification_submitted',
  'app_error',
] as const;

export type AnalyticsEventName = (typeof ANALYTICS_EVENTS)[number];

export function trackEvent(
  name: AnalyticsEventName,
  userId: string | null,
  properties: Record<string, unknown> = {},
): void {
  if (!isSupabaseConfigured) return;
  const supabase = getSupabaseClient();
  if (!supabase) return;
  void supabase
    .from('analytics_events')
    .insert({ user_id: userId, event_name: name, properties })
    .then(
      () => undefined,
      () => undefined,
    );
}
