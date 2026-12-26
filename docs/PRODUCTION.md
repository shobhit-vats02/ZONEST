# ZONEST — Production / Go-Live Checklist

Everything in the codebase is built. This doc lists the **operations
steps only you can do** (they need your Supabase project, Apple/
Google accounts, and credentials that must never live in git).

## 0. Public prototype demo data (Vercel)

The app's sample listings, roommate profiles and housing groups are
client-side, read-only fixtures. They are never inserted into Supabase.
They are enabled by default so the public prototype remains populated
even if a deployment is missing an environment variable. To disable demo
content, open the Vercel project → **Settings → Environment Variables**
and set:

- `EXPO_PUBLIC_DEMO_MODE` = `false` (Production; also Preview if needed)

`EXPO_PUBLIC_DEMO_MODE=true` can also be set explicitly, but it is not
required. Redeploy after changing the variable because Expo inlines
public environment variables at build time. Demo browsing is public and
read-only; sign-in, user profiles, real enquiries, messaging and
Supabase writes continue to use the existing authenticated backend flows.

## 1. Backend (one-time)

- [ ] Create the Supabase project; apply migrations **1 → 5 in
      filename order** (`docs/SETUP_SUPABASE.md` §2). Phase 5 last —
      its policies and triggers reference earlier tables.
- [ ] Promote yourself to admin (SQL in SETUP §2). Verify
      Settings → Admin console appears.
- [ ] Authentication → enable Email provider; set Site URL + redirect
      allow-list (`zonest://callback`, `zonest://reset-password`,
      plus your EAS/Expo Go variants on dev devices).
- [ ] Custom SMTP (strongly recommended before launch): Supabase
      built-in email is rate-limited and sender-scoped.
- [ ] Backups: enable Point-in-Time Recovery if you move to Pro;
      otherwise schedule `pg_dump` — all user data is in Postgres +
      Storage buckets (`avatars`, `property-images`,
      `verification-docs`).

## 2. Mobile builds (EAS)

- [ ] `eas init` once (writes `extra.eas.projectId` into app.json) —
      required for push token registration on Android dev builds.
- [ ] Build a **development build** (`eas build --profile development`)
      to test push + native modules (Expo Go cannot receive push).
- [ ] Production profiles already exist in `eas.json`; configure
      store credentials when `eas build` prompts.
- [ ] Push credentials: Apple Push Notification key (APNs) for iOS
      and Firebase Cloud Messaging server key for Android, added via
      `eas credentials` (never commit them).

## 3. Push sending (server half — implemented, needs deploy)

Token **registration** ships in the app (`push_tokens` table, plus the
Android `zonest-default` channel created at registration, plus a root
push-tap listener that deep-links through the same tested routing as
the inbox). **Sending** is implemented as a Supabase Edge Function:
`supabase/functions/send-push/index.ts` (full runbook in that folder's
`README.md`).

- [ ] Deploy: `supabase functions deploy send-push --no-verify-jwt`
      (the function authenticates itself — webhook secret header, or
      service-role bearer fallback; never put the service-role key in
      the app or git).
- [ ] Recommended: `supabase secrets set PUSH_WEBHOOK_SECRET=<random>`
      and use the `x-zonest-push-secret` header.
- [ ] Dashboard → Database → Webhooks: on INSERT into
      `public.notifications`, target the `send-push` Edge Function with
      the header above. Every trigger-written notification then fans
      out to the user's devices (Expo Push API, chunks of 100, dead
      tokens pruned on `DeviceNotRegistered`).
- [ ] Smoke test per the function README (dev build + test row).

The sender's copy is a port of the tested mapping in
`apps/mobile/src/features/notifications/notificationCopy.ts` — that
file is the source of truth; keep the two in sync. Until the webhook
exists, users still get the full in-app inbox (bell badge polls every
30s and deep-links identically). Delivery on a real device additionally
needs `eas init` + APNs/FCM credentials (§2) — Expo Go cannot receive
remote push.

## 4. Verification reviews (ops habit)

- ID submissions land in **Settings → Admin console → Verifications**.
- Documents live in the **private** `verification-docs` bucket;
  the console views them via 10-minute signed URLs. Approve only
  when the document is legible and matches the account name.
- Rejected members see your note (or the default guidance) and can
  resubmit once.

## 5. Analytics sanity queries (SQL editor)

```sql
-- funnel counts, last 30 days
select event_name, count(*) from public.analytics_events
where created_at > now() - interval '30 days'
group by event_name order by 2 desc;

-- crash reports
select created_at, properties from public.analytics_events
where event_name = 'app_error' order by created_at desc limit 20;
```

## 6. Store submission notes

- **Privacy policy URL** (required by both stores): host a page
  covering: email/account data, profile + lifestyle answers,
  listing photos, ID documents (verification, private, reviewer-only),
  messages, device push tokens, first-party analytics events.
  Declare the ID-document collection in Google Play's Data Safety
  form explicitly.
- **Account deletion**: the app has in-app deletion (Settings →
  Your data). Google Play also requires a web URL where users can
  request deletion — host a simple page linking to instructions (or
  a form that emails support), pointing back to the in-app flow.
- **Suspension is app-level**: suspended users see a suspended
  screen and vanish from discovery. For a hard ban, also ban the
  user in Supabase Auth (Authentication → Users → Ban) so tokens
  die server-side.
- Crash reporting today = in-app ErrorBoundary + `app_error`
  analytics events. If you outgrow that, Sentry's Expo SDK is a
  drop-in next step (needs a DSN + config plugin — deliberately not
  bundled unverified).

## 7. Pre-launch live checks

Run `docs/PHASE5_REPORT.md` §7 (trust/admin/notifications end-to-end
with three accounts) plus the earlier phases' checklists
(`PHASE1_REPORT §14`, `PHASE2_REPORT §7`, `PHASE3_REPORT §7`,
`PHASE4_REPORT §7`) on a real dev build against your project.
