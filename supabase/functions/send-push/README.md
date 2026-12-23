# send-push — ZONEST remote push sender

Server half of push notifications. The app only *registers* device tokens
(`push_tokens` table); this Edge Function *sends*, so no sending credential
ever ships in the client.

## Deploy

```sh
# from the repo root, with the Supabase CLI linked to your project
supabase functions deploy send-push --no-verify-jwt
```

`--no-verify-jwt` is required because this function authenticates itself:
Database Webhooks send custom headers, not user JWTs. The manual check in
`index.ts` accepts either

- `x-zonest-push-secret: <secret>` — when the `PUSH_WEBHOOK_SECRET` secret
  below is set (recommended), or
- `Authorization: Bearer <service_role key>` — when it is not set.

## Secrets

`SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are injected by the platform
automatically — never commit them. Recommended extra:

```sh
# generate a long random value, then:
supabase secrets set PUSH_WEBHOOK_SECRET=<random-64-char-value>
```

## Trigger: Database Webhook on notifications

1. Supabase Dashboard → **Database → Webhooks → Create a new webhook**.
2. Table: `public.notifications`, event: **INSERT**, type: **Edge Function**.
3. Function: `send-push`.
4. Headers: add `x-zonest-push-secret` with the same value as the secret
   above (or the `Authorization` bearer header instead).
5. Save. Every trigger-written notification (connection, message, group,
   enquiry, visit, …) now also fans out a remote push to that user's
   registered devices. The in-app inbox still works exactly as before if
   this webhook is removed.

Direct invocation with `{ "user_id", "type", "payload" }` works too, using
the same auth headers.

## Behaviour

- Copy is ported from
  `apps/mobile/src/features/notifications/notificationCopy.ts` — keep them
  in sync (message pushes never include a message preview).
- Sends via the Expo Push API (`exp.host/--/api/v2/push/send`) in chunks of
  100 on Android channel `zonest-default` (created by the app at
  registration time).
- Tokens Expo reports as `DeviceNotRegistered` are deleted from
  `push_tokens`; tokens are never logged or returned in responses.
- Requires real push credentials for delivery on a dev/production build:
  run `eas init` and configure APNs/FCM via `eas credentials`
  (see `docs/PRODUCTION.md` §2). Expo Go cannot receive remote push.

## Smoke test

1. Install a development build on a phone, sign in, confirm a row appears
   in `push_tokens` (Table Editor).
2. SQL Editor:
   `insert into public.notifications (user_id, type, payload)`
   `values ('<that-user-id>', 'connection_request', '{"actor_name":"Smoke Test"}');`
3. The phone should receive "New connection request — Smoke Test wants to
   connect with you." Tapping it opens the Connections screen. Function
   logs (Dashboard → Edge Functions → send-push) should show
   `{ "ok": true, "sent": 1, … }`. Delete the test row afterwards if you
   like — the inbox row is harmless either way.
