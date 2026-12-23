# ZONEST — Phase 5 Completion Report

**Phase:** 5 of 5 — Trust & safety, admin/moderation, notifications, verification, production hardening
**Branch:** `phase-5-trust` (from Phase 4 @ `2cec91d`)
**Gate rule honoured:** Phase 5 started only after your explicit approval ("proceed").

---

## 1. What Phase 5 delivers

- **Blocking (people)** — block from any chat or candidate profile (header menu). Blocking is anonymous, severs the connection, and is enforced in Postgres: the Phase 3/4 insert policies now refuse connection requests, messages, and group invitations between a blocked pair in either direction (`is_blocked_between`). Settings → Blocked people lists blocks with one-tap unblock.
- **Reporting (people + listings)** — the Phase 2 listing report sheet already existed; Phase 5 adds the mirror for people (categorised + optional details, tied to the chat context when reported from chat). Reports are anonymous to the reported party and land in the admin queue.
- **Admin console** (`/admin`, Settings entry shown only to admins) — one merged, newest-first moderation queue for listing + member reports with the status lifecycle (submitted → under review → action required → resolved/dismissed), moderation actions per report (hide a reported property; suspend a reported member), and the ID-verification review queue. RLS (`is_admin`) is the real gate; the UI gate is cosmetic. First-admin promotion is one documented SQL line (SETUP §2).
- **Suspension** — `profiles.suspended_at`: suspended members are signed out of the app experience (dedicated suspended screen at the root gate), disappear from discovery (RLS-level), and can be reinstated from the queue. Hard auth-level bans remain an ops action (PRODUCTION §6).
- **ID verification** — members submit a document photo (passport/licence/Aadhaar/other) to a **private** bucket; admins review via short-lived signed URLs in the console; approval flips `profiles.id_verified` by database trigger. The badge ("ID verified") shows on roommate profiles and group member lists — the document itself is never public.
- **Notifications inbox** — durable, trigger-written notifications for connection requests/accepts, new messages, group invitations + responses, visit-proposal responses, enquiries (new + owner-driven updates), and visits (new + status updates). Clients cannot forge rows (no INSERT grant; SECURITY DEFINER triggers only). Copy + deep-link routing live in one pure, tested module (`notificationCopy.ts`); the dashboard bell shows a live unread badge (30s poll).
- **Push registration** — Expo Notifications token registration on install/login (honest states: Expo Go → unavailable, denied → denied, no projectId → unavailable). Sending is server-side by design; `docs/PRODUCTION.md` §3 has the Edge Function pattern. The `expo-notifications` config plugin was added to `app.json`.
- **Group admin polish (from Phase 4 report §6.3)** — admins can promote members to admin or demote them (with confirmations), and a database trigger refuses removing/demoting the **last** admin while members remain, with a readable client error.
- **Production hardening**
  - Global **ErrorBoundary** crash screen (self-contained, no theme dependency) with retry + opt-in crash report → `app_error` analytics event.
  - **Atomic onboarding**: new `complete_onboarding()` RPC writes profile + preferences in one transaction (with automatic fallback to the old sequential writes if the migration isn't applied yet).
  - **Account export + deletion** in Settings: export downloads/shares your data as JSON; deletion runs `delete_my_account()` (auth-user cascade) after best-effort storage cleanup, with a destructive-confirm dialog.
  - **First-party analytics**: `analytics_events` table + fire-and-forget `trackEvent` (never blocks UX); instrumented funnel points: onboarding_completed, listing_published, connection_accepted, group_created, visit_booked, report_submitted, verification_submitted, app_error.
  - **Privilege-escalation guard**: a trigger pins `is_admin`/`id_verified`/`suspended_at` on profile updates unless the caller is an admin (or a definer/SQL context) — members cannot promote or verify themselves through the normal profile path.
  - Font payload note from Phase 1: verified by grep that only the 7 used font weights are imported anywhere — the payload was already minimal.

## 2. Database (`supabase/migrations/20261224000000_phase5_trust.sql`)

- `profiles`: + `is_admin`, `id_verified`, `suspended_at` (+ guard trigger, `is_admin()`/`is_suspended()` definers, admin read/update policies, suspended-excluded discovery policies).
- `user_blocks` (+ `is_blocked_between()`), `user_reports` (status lifecycle mirrors `listing_reports`), admin select/update on both report tables, admin property-update policy.
- `notifications` (+ `enqueue_notification()` definer, triggers on connections/messages/group invitations/visit responses/enquiries/visits; no client INSERT).
- `push_tokens`, `verification_submissions` (+ private `verification-docs` bucket with owner-folder + admin-read storage policies, approval trigger flips the badge), `analytics_events` (insert-own, admin-read).
- Policy amendments: block gates added to `connections_insert_requester`, `messages_insert_participants`, `invitations_insert_member_connected`.
- `guard_last_group_admin()` trigger (delete + demote), `complete_onboarding(jsonb, jsonb)` RPC, `delete_my_account()` RPC.

## 3. Code structure (new in Phase 5)

| Area | Files |
|---|---|
| Pure logic (tested) | `src/features/notifications/notificationCopy.ts` (12 tests), `src/features/admin/reportQueue.ts` (7 tests) |
| Types/constants | `src/features/trust/{trustTypes,trustConstants}.ts`, `Profile` extended in `src/types/database.ts` |
| Services | `src/services/{trustService,notificationService,adminService,analyticsService}.ts`; `profileService.completeOnboarding` (RPC + fallback) |
| Hooks | `features/notifications/useNotificationQueries.ts`, `features/trust/{useTrustQueries,useTrustActions}.ts`, `features/admin/useAdminQueries.ts` |
| Components | `src/components/trust/{VerifiedBadge,UserReportSheet}.tsx`, `src/components/notifications/NotificationRow.tsx` (shared `SheetShell`/`SuccessPanel` now exported) |
| Screens/routes | `NotificationsScreen` (real inbox at `/notifications`), `BlockedPeopleScreen` `/blocked`, `VerifyIdentityScreen` `/verify`, `AdminScreen` `/admin`; Settings safety/data sections; Chat + Candidate report/block menus; GroupDetail promote/demote + badges; dashboard bell badge + push registration; root suspension gate + ErrorBoundary |

## 4. Verification — what was actually tested here

| Gate | Result |
|---|---|
| `tsc --noEmit` (strict) | ✅ PASS |
| ESLint | ✅ 0 problems |
| Jest | ✅ 17 suites, **135/135 tests pass** (23 new: notification copy/route/time mapping incl. unknown-type degradation and future-timestamp clamping; report-queue merge determinism, terminal-state transitions, open counts; VerifiedBadge + NotificationRow rendering/press/unread states) |
| `expo-doctor` | ✅ 20/20 |
| `expo export` Android + iOS | ✅ both bundle (Hermes) |
| Secrets scan | ✅ clean; no `.env` committed |

One component bug was caught by tests during the build (a duplicate "Unread" accessibility label on the notification dot — removed; the row already announced unread state).

## 5. NOT verified — needs your Supabase project + real accounts/devices

- Applying the Phase 5 migration to Postgres (the largest SQL surface yet: 2 RPCs, 1 private bucket, 10 poll/notification triggers, 3 amended policies, 2 guard triggers — reviewed and TS-mirrored here, not executed against Postgres in this sandbox).
- End-to-end trust flows under real RLS: block → attempts to message/request/invite fail in both directions; admin queue actions (hide property, suspend → suspended screen on next launch; reinstate); verification submit → admin signed-URL view → approve → badge appears in Rooms/groups; notification rows appear per trigger and deep-link correctly.
- Push token registration on a real **dev build** (`eas init` projectId + APNs/FCM credentials are yours to add — PRODUCTION §2/§3). Expo Go correctly reports "unavailable".
- `delete_my_account()` against a throwaway account (auth-user deletion from a definer function + FK cascade completeness), and export-JSON sanity.
- Crash screen: reachable by code path review (ErrorBoundary export); force a throw temporarily on a dev build to eyeball it.

**Until Supabase is connected (see updated `docs/SETUP_SUPABASE.md` — now Phases 1–5), trust screens show honest not-connected / sign-in states.**

## 6. Known limitations (deliberate)

1. **Push sending is not in the app (by design)** — registration only; the sender is a documented Edge Function pattern (PRODUCTION §3). Inbox + badge poll are fully functional meanwhile.
2. **Suspension is app-gated, not an auth ban** — suspended users see the suspended screen and vanish from discovery, but a technically-minded user with the anon key could still call APIs directly. Pair with Supabase Auth "Ban user" for hard enforcement (PRODUCTION §6).
3. **Verification is manual review** — no OCR/document-verification provider. Fine at launch scale; swap the review queue for a provider webhook later without changing the badge model.
4. **Analytics are client-emitted** (RLS ensures own-row inserts; a modified client could emit junk events). Acceptable for first-party product metrics; treat counts as directional until/if server-side emission lands.
5. **Account deletion storage cleanup is best-effort** — DB rows cascade authoritatively; if a storage delete fails, orphaned objects remain under the (now-deleted) uid folder in private/public buckets. A scheduled cleanup job keyed on `analytics_events`/bucket listing can sweep these.
6. **Crash reporting is first-party** (`app_error` events + in-app boundary). Sentry remains a documented optional upgrade (PRODUCTION §6) — not bundled unverified.
7. **Admin queue is capped** (latest 100 reports per kind, 50 pending verifications) — fine at launch scale; paginate when volume grows.

## 7. Manual verification checklist (three accounts + admin, after Supabase setup)

1. Apply migrations 1→5; promote account A to admin (SETUP §2 SQL). Sign in as A, B, C; complete onboarding for all.
2. **Notifications**: B sends A a connection request → A's bell badge increments within ~30s (or immediately on opening Dashboard); tap → lands on Connections, marked read. Accept → B notified. Message A↔B → realtime + `new_message` notification with deep link to chat. Repeat spot-checks: group invite (A→C), visit proposal response, enquiry + visit lifecycle from Phase 2 flows.
3. **Blocking**: as B, open chat with A → Block A (confirm). Verify: connection gone for both; B can't re-request A; A can't message B (attempt from a stale chat if reachable) or invite B to a group; A doesn't appear in B's discovery. Unblock from Settings → Blocked people; re-verify contact works.
4. **Reporting + moderation**: as C, report B from B's profile (harassment + details) and report one of B's listings. As A (`/admin`): both appear in Reports with reporter names; move member report to Under review, then Resolve; hide the reported property (confirm it leaves public search); on a second report, Suspend the member — sign in as that member on another device/account session and confirm the suspended screen; reinstate and confirm access returns.
5. **Verification**: as B, Settings → Identity verification → submit licence photo. As A (Admin → Verifications): View document (signed URL loads), Approve. As B: badge shows on own settings row; as C, B's roommate profile and group member row show "ID verified". Submit a blurry photo as C, Reject with a note; C sees the note + resubmit path.
6. **Groups**: as group admin, promote a member (badge/role updates for all), demote them back; attempt to demote/leave as the last admin with members present → blocked with the readable error. Demoting works again once a second admin exists.
7. **Data**: as C, Settings → Export my data → JSON arrives via share sheet with expected sections. On a **throwaway** account D: delete account → signed out; sign-up again with same email works (fresh profile); D's listings/chats/groups are gone for others.
8. **Hardening**: onboarding on a fresh account completes (RPC path when migration applied; temporarily test fallback by pointing at a project without Phase 5 — optional). Force a crash behind a dev flag/build if you want to eyeball the ErrorBoundary; tap "Send crash report" and confirm an `app_error` row in SQL.
9. Airplane-mode spot checks (send message while someone blocks you mid-chat, submit report offline) + large-font/dark-light passes on the new screens.

## 8. To run locally

```sh
pnpm install
cp apps/mobile/.env.example apps/mobile/.env   # EXPO_PUBLIC_SUPABASE_URL + ANON_KEY
pnpm start
pnpm check   # tsc + eslint + jest + doctor
```

---

**Phase 5 is complete. All five phases are now built and headless-tested; what's left is your Supabase project, a dev build, and the live checklists — `docs/PRODUCTION.md` is the go-live path. Stopping here.**
