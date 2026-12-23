// ZONEST — remote-push sender (Supabase Edge Function, Deno).
//
// Registration lives in the app (`push_tokens` rows, written by
// `notificationService.registerPushToken`); SENDING lives here so no
// sending credential ever touches a client. Trigger it from a Database
// Webhook on INSERT into `public.notifications` (rows are written by the
// Phase 5 DB triggers), or invoke it directly with
// `{ user_id, type, payload }`.
//
// Auth: if the `PUSH_WEBHOOK_SECRET` secret is set, callers must send it
// as the `x-zonest-push-secret` header (constant-time compared). If it is
// unset, the `Authorization: Bearer <service_role key>` header is required
// instead. Deploy with `--no-verify-jwt` (see README in this folder) —
// this manual check is the gate, because DB webhooks send headers, not
// user JWTs. `service_role` is read from the platform-injected env var
// at runtime only; it is never committed anywhere.
//
// Copy sync: `copyFor` below is a deliberate port of the tested mapping in
// `apps/mobile/src/features/notifications/notificationCopy.ts` (that file
// is the source of truth — if a notification type's copy changes there,
// change it here too). Message notifications intentionally never include
// a message preview, matching the inbox behaviour.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

/** Must match `PUSH_ANDROID_CHANNEL_ID` in the app's notificationService. */
const ANDROID_CHANNEL_ID = 'zonest-default';
const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';
const EXPO_PUSH_CHUNK = 100;
const EXPO_TOKEN_RE = /^(ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9_-]+\]$/;

interface NotificationEvent {
  userId: string;
  type: string;
  payload: Record<string, unknown>;
  notificationId?: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asString(value: unknown): string | undefined {
  return typeof value === 'string' && value ? value : undefined;
}

/** Constant-time-ish equality for secret comparison. */
function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// --- Copy: port of apps/mobile/src/features/notifications/notificationCopy.ts

function copyFor(type: string, payload: Record<string, unknown>): { title: string; body: string } {
  const actor = asString(payload.actor_name)?.trim() || 'A member';
  const status = asString(payload.status);
  const response = asString(payload.response);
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
      if (response === 'going') {
        return { title: 'Visit plan update', body: `${actor} is going to the proposed visit.` };
      }
      if (response === 'cant_go') {
        return { title: 'Visit plan update', body: `${actor} can’t make the proposed visit.` };
      }
      return { title: 'Visit plan update', body: `${actor} responded to a visit proposal.` };
    case 'new_enquiry':
      return { title: 'New enquiry', body: 'Someone enquired about your home.' };
    case 'enquiry_update':
      if (status === 'viewed') {
        return { title: 'Enquiry update', body: 'The owner viewed your enquiry.' };
      }
      if (status === 'responded') {
        return { title: 'Enquiry update', body: 'The owner responded to your enquiry.' };
      }
      if (status === 'interested') {
        return { title: 'Enquiry update', body: 'The owner marked interest — open your enquiries.' };
      }
      return { title: 'Enquiry update', body: 'Your enquiry was updated.' };
    case 'new_visit':
      return { title: 'New visit requested', body: 'Someone requested a visit to your home.' };
    case 'visit_update':
      if (status === 'confirmed') {
        return { title: 'Visit update', body: 'Your visit is confirmed.' };
      }
      if (status === 'rescheduled') {
        return { title: 'Visit update', body: 'Your visit was rescheduled.' };
      }
      if (status === 'declined') {
        return { title: 'Visit update', body: 'The owner declined your visit request.' };
      }
      if (status === 'completed') {
        return { title: 'Visit update', body: 'Your visit was marked completed.' };
      }
      return { title: 'Visit update', body: 'Your visit was updated.' };
    default:
      return { title: 'Notification', body: 'Tap to view.' };
  }
}

/** Informational deep link; the app recomputes its route from `type` + ids. */
function routeFor(type: string, payload: Record<string, unknown>): string | null {
  const connectionId = asString(payload.connection_id);
  const groupId = asString(payload.group_id);
  switch (type) {
    case 'connection_request':
    case 'connection_accepted':
      return '/connections';
    case 'new_message':
      return connectionId ? `/chat/${connectionId}` : '/connections';
    case 'group_invitation':
      return '/groups';
    case 'group_invitation_accepted':
    case 'group_invitation_declined':
    case 'visit_response':
      return groupId ? `/group/${groupId}` : '/groups';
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
 * Accepts both invocation shapes:
 * - Supabase Database Webhook: `{ type: 'INSERT', table, record: {...row} }`
 * - Direct call: `{ user_id, type, payload }`
 */
function parseEvent(body: unknown): NotificationEvent | null {
  if (!isRecord(body)) return null;
  const source = isRecord(body.record) ? body.record : body;
  const userId = asString(source.user_id);
  const type = asString(source.type);
  if (!userId || !type || type.length < 2 || type.length > 60) return null;
  return {
    userId,
    type,
    payload: isRecord(source.payload) ? source.payload : {},
    notificationId: asString(source.id) ?? asString(body.notification_id),
  };
}

function jsonResponse(payload: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

interface ExpoTicket {
  status?: string;
  message?: string;
  details?: { error?: string };
}

Deno.serve(async (req: Request) => {
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse({ ok: false, error: 'server_misconfigured' }, 500);
  }

  // Auth: dedicated webhook secret when configured, else service-role bearer.
  const webhookSecret = Deno.env.get('PUSH_WEBHOOK_SECRET')?.trim();
  let authorized: boolean;
  if (webhookSecret) {
    const provided =
      req.headers.get('x-zonest-push-secret') ??
      req.headers.get('x-webhook-secret') ??
      '';
    authorized = safeEqual(provided, webhookSecret);
  } else {
    const bearer = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '') ?? '';
    authorized = safeEqual(bearer, serviceRoleKey);
  }
  if (!authorized) return jsonResponse({ ok: false, error: 'unauthorized' }, 401);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ ok: false, error: 'invalid_json' }, 400);
  }
  const event = parseEvent(body);
  if (!event) return jsonResponse({ ok: false, error: 'invalid_event' }, 400);

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: tokenRows, error: tokenError } = await supabase
    .from('push_tokens')
    .select('token')
    .eq('user_id', event.userId);
  if (tokenError) {
    console.error(`send-push: token lookup failed (${tokenError.message})`);
    return jsonResponse({ ok: false, error: 'token_lookup_failed' }, 500);
  }

  const tokens = ((tokenRows ?? []) as Array<{ token: string }>)
    .map((row) => row.token)
    .filter((token) => EXPO_TOKEN_RE.test(token));
  if (tokens.length === 0) {
    return jsonResponse({ ok: true, sent: 0, pruned: 0, tokens: 0 });
  }

  const { title, body: text } = copyFor(event.type, event.payload);
  const route = routeFor(event.type, event.payload);
  const data: Record<string, unknown> = {
    type: event.type,
    notification_id: event.notificationId ?? null,
    route,
  };
  // Carry the ids the app's tap handler routes from (connection_id,
  // group_id, …). Payload values are DB-controlled strings, never secrets.
  for (const [key, value] of Object.entries(event.payload)) {
    if (key !== 'type' && key !== 'notification_id' && key !== 'route') data[key] = value;
  }

  const deadTokens: string[] = [];
  let sent = 0;
  for (let i = 0; i < tokens.length; i += EXPO_PUSH_CHUNK) {
    const chunk = tokens.slice(i, i + EXPO_PUSH_CHUNK);
    const messages = chunk.map((to) => ({
      to,
      title,
      body: text,
      sound: 'default',
      channelId: ANDROID_CHANNEL_ID,
      data,
    }));
    let tickets: ExpoTicket[] = [];
    try {
      const res = await fetch(EXPO_PUSH_URL, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Accept-Encoding': 'gzip',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(messages),
      });
      const parsed: unknown = await res.json().catch(() => null);
      if (!res.ok || !isRecord(parsed) || !Array.isArray(parsed.data)) {
        console.error(`send-push: Expo push API responded ${res.status}`);
        continue;
      }
      tickets = parsed.data as ExpoTicket[];
    } catch (err) {
      console.error(`send-push: Expo push request failed (${String(err)})`);
      continue;
    }
    tickets.forEach((ticket, index) => {
      const token = chunk[index];
      if (!token) return;
      if (ticket.status === 'ok') {
        sent += 1;
      } else if (ticket.details?.error === 'DeviceNotRegistered') {
        deadTokens.push(token);
      } else if (ticket.details?.error) {
        console.error(`send-push: ticket error ${ticket.details.error} for type ${event.type}`);
      }
    });
  }

  // Prune tokens Expo reports as permanently gone so tables stay honest.
  let pruned = 0;
  if (deadTokens.length > 0) {
    const { error: deleteError } = await supabase
      .from('push_tokens')
      .delete()
      .in('token', deadTokens);
    if (deleteError) {
      console.error(`send-push: token prune failed (${deleteError.message})`);
    } else {
      pruned = deadTokens.length;
    }
  }

  return jsonResponse({ ok: true, sent, pruned, tokens: tokens.length });
});
