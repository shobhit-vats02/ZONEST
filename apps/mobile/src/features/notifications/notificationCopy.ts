// Notification copy + deep-link routing.
//
// The database triggers (Phase 5 migration) store only `type` +
// `payload`; all human text lives here so the inbox UI and any future
// server-side push sender render identical copy from one tested
// mapping. Unknown types degrade to honest generic copy, never a
// fabricated message preview.

import type { Href } from 'expo-router';

export interface NotificationPayload {
  actor_id?: string;
  actor_name?: string;
  connection_id?: string;
  group_id?: string;
  invitation_id?: string;
  proposal_id?: string;
  property_id?: string;
  enquiry_id?: string;
  visit_id?: string;
  status?: string;
  response?: string;
}

export interface AppNotification {
  id: string;
  userId: string;
  type: string;
  payload: NotificationPayload;
  isRead: boolean;
  createdAt: string;
}

export interface NotificationCopy {
  title: string;
  body: string;
}

function actorName(payload: NotificationPayload): string {
  return payload.actor_name?.trim() ? payload.actor_name : 'A member';
}

export function notificationCopy(notification: AppNotification): NotificationCopy {
  const { type, payload } = notification;
  const actor = actorName(payload);
  switch (type) {
    case 'connection_request':
      return { title: 'New connection request', body: `${actor} wants to connect with you.` };
    case 'connection_accepted':
      return { title: 'You’re connected', body: `${actor} accepted your request — say hello.` };
    case 'new_message':
      return { title: actor, body: 'You have a new message in Rooms.' };
    case 'group_invitation':
      return { title: 'Group invitation', body: `${actor} invited you to join a group.` };
    case 'group_invitation_accepted':
      return { title: 'Invitation accepted', body: `${actor} joined your group.` };
    case 'group_invitation_declined':
      return { title: 'Invitation declined', body: `${actor} declined your group invitation.` };
    case 'visit_response':
      if (payload.response === 'going') {
        return { title: 'Visit plan update', body: `${actor} is going to the proposed visit.` };
      }
      if (payload.response === 'cant_go') {
        return { title: 'Visit plan update', body: `${actor} can’t make the proposed visit.` };
      }
      return { title: 'Visit plan update', body: `${actor} responded to a visit proposal.` };
    case 'new_enquiry':
      return { title: 'New enquiry', body: 'Someone enquired about your home.' };
    case 'enquiry_update':
      if (payload.status === 'viewed') {
        return { title: 'Enquiry update', body: 'The owner viewed your enquiry.' };
      }
      if (payload.status === 'responded') {
        return { title: 'Enquiry update', body: 'The owner responded to your enquiry.' };
      }
      if (payload.status === 'interested') {
        return { title: 'Enquiry update', body: 'The owner marked interest — open your enquiries.' };
      }
      return { title: 'Enquiry update', body: 'Your enquiry was updated.' };
    case 'new_visit':
      return { title: 'New visit requested', body: 'Someone requested a visit to your home.' };
    case 'visit_update':
      if (payload.status === 'confirmed') {
        return { title: 'Visit update', body: 'Your visit is confirmed.' };
      }
      if (payload.status === 'rescheduled') {
        return { title: 'Visit update', body: 'Your visit was rescheduled.' };
      }
      if (payload.status === 'declined') {
        return { title: 'Visit update', body: 'The owner declined your visit request.' };
      }
      if (payload.status === 'completed') {
        return { title: 'Visit update', body: 'Your visit was marked completed.' };
      }
      return { title: 'Visit update', body: 'Your visit was updated.' };
    default:
      return { title: 'Notification', body: 'Tap to view.' };
  }
}

/** Deep link for a notification tap; null = nowhere sensible to go. */
export function notificationRoute(notification: AppNotification): Href | null {
  return routeForType(notification.type, notification.payload);
}

function routeForType(type: string, payload: NotificationPayload): Href | null {
  switch (type) {
    case 'connection_request':
    case 'connection_accepted':
      return '/connections';
    case 'new_message':
      return payload.connection_id ? `/chat/${payload.connection_id}` : '/connections';
    case 'group_invitation':
      return '/groups';
    case 'group_invitation_accepted':
    case 'group_invitation_declined':
    case 'visit_response':
      return payload.group_id ? `/group/${payload.group_id}` : '/groups';
    case 'new_enquiry':
    case 'enquiry_update':
      return '/enquiries';
    case 'new_visit':
    case 'visit_update':
      return '/visits';
    default:
      return null;
  }
}

/**
 * Deep link for a tapped remote push. Push `data` arrives without a full
 * notification row, so the prestigious bits (`type`, `connection_id`,
 * `group_id`) are read defensively: flat fields win, a nested `payload`
 * object (mirroring the DB row) is also accepted. Anything malformed or
 * unknown yields null — never a guessed screen. The server sender
 * (`supabase/functions/send-push`) puts exactly these fields in `data`.
 */
export function notificationRouteFromPushData(
  data: Record<string, unknown> | null | undefined,
): Href | null {
  if (!data || typeof data.type !== 'string' || !data.type) return null;
  const asString = (value: unknown): string | undefined =>
    typeof value === 'string' && value ? value : undefined;
  const payload: NotificationPayload = {
    connection_id: asString(data.connection_id),
    group_id: asString(data.group_id),
  };
  if (data.payload && typeof data.payload === 'object') {
    Object.assign(payload, data.payload as NotificationPayload);
  }
  return routeForType(data.type, payload);
}

/** Compact relative time ("now", "5m", "2h", "3d", "12 Dec"). Pure given `nowMs`. */
export function timeAgo(isoCreatedAt: string, nowMs: number = Date.now()): string {
  const then = new Date(isoCreatedAt).getTime();
  if (Number.isNaN(then)) return '';
  const diffSeconds = Math.max(0, Math.floor((nowMs - then) / 1000));
  if (diffSeconds < 60) return 'now';
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d`;
  return new Date(then).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}
