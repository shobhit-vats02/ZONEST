# ZONEST — Final Repository Audit & Handover

**Date:** 2026-12-21 · **HEAD:** `9f86ea9` (branch `phase-5-trust`) · **Scope:** read-only audit; no files changed, nothing deleted.

> **Verdict:** All five phases are genuinely implemented in code (not placeholders) and committed. The project is **not production-verified**: no migration has been executed against a live Supabase Postgres and no device build has been run. One type defect was found by this audit (Finding F1) — everything else passed fresh gate re-runs.

---

## 1. Workspace & repository integrity

| Check | Result |
|---|---|
| Git status | Clean tree; nothing saved-but-uncommitted |
| Tracked files | **200 files, ~1.7 MB of source** (src 128, app routes 37, assets 6, migrations 5, docs 7, configs) |
| Branches | `main` (P1) → `phase-2-marketplace` → `phase-3-roommates` → `phase-4-groups` → `phase-5-trust` (current) |
| History | 7 commits, `.git` = **2.0 MB**, healthy (earlier loose-object bloat was gc'd: 152 MB → ~1 MB) |
| Remote | **None configured** — GitHub push was not possible from the sandbox (no remote, no credentials) |

**Portable export (created in this audit):** `/home/user/zonest-complete.bundle` (1.1 MB, `git bundle verify` → "complete history"). It contains all branches and history up to `9f86ea9`. It does **not** contain this audit doc (written after the bundle, left uncommitted per your stop instruction).

Restore anywhere:

```sh
git clone zonest-complete.bundle zonest && cd zonest
git checkout phase-5-trust
# optional: push to your own GitHub repo
git remote add origin <your-repo-url> && git push origin --all
```

**"Workspace over budget" investigation.** The warning is platform-side accounting of everything on disk, not app code. Current usage: root `node_modules/` **614 MB** (pnpm store) + `.tools/` **260 MB** (local Node 22/pnpm — this sandbox has no usable system toolchain) + `apps/mobile/dist/` 9.7 MB (export output) vs **1.7 MB of actual tracked source**. Everything large is gitignored/regenerable (`node_modules/`, `.tools/`, `dist/`, `.expo/`, `.env` are all in `.gitignore`). The complete project recovers from Git alone: clone → `pnpm install` → done. No required source, asset, migration or config is missing; `git ls-files --others --exclude-standard` is empty (nothing needed is untracked).

Generated files **not** saved, by design: `node_modules/` (reinstall), `apps/mobile/dist/` (export output, regenerate with `npx expo export`), `.expo/` type cache (regenerates), local Node toolchain in `.tools/` (use nodejs.org Node 22 on your machine).

## 2. Implementation audit (evidence per area)

| Area | Evidence | Verdict |
|---|---|---|
| Property creation/publishing | `ListingWizard` (multi-step) → `listingService.saveListing` (uploads photos first, zero-photo drafts allowed) → publish gate (≥1 photo, `setPropertyStatus`); generated `monthly_known_total`; owner analytics on first publish | **Genuine** |
| Search & filters | `propertyService.fetchPropertiesPage` + `propertyFilters` (normalize/sanitize/count), availability/category/price filters, deterministic ranking (`ranking.ts`, never displayed as a fake score), Discover feed + persisted search history | **Genuine** (client-ranked over a bounded candidate pool — server-side ranking is a scale-up step, documented) |
| Enquiries & visits | `engagementService` create/list/respond; client transition maps **mirrored by DB triggers** (`enforce_enquiry_transition`, `enforce_visit_transition`, half-open `prevent_visit_conflict`) | **Genuine** |
| Compatibility engine | `compatibility.ts`: hard filters first (city, budget overlap incl. touching ranges, smoking, pets), 7 weighted categories summing to 100, missing-data floor 35 + completeness, canonical pair ordering, symmetric/deterministic — 22 invariant tests | **Genuine** |
| Connections & messaging | Pair-unique connection rows (decline/cancel = delete), RLS gate: messages require `status='accepted'` at the database level; Realtime + 15 s poll fallback, read receipts, unread counts | **Genuine** |
| Group compatibility & budget | `groupCompatibility.ts`: mean pairwise −10/conflicting pair, named conflicts, per-member averages; shared budget = lowest member maximum × N with partial-data honesty — 13 tests | **Genuine** |
| Group shortlist & visits | Shared shortlist (saved-home sourcing), approve/pass votes with tallies, visit proposals + going/can't-go responses as coordination layer over Phase 2 booking | **Genuine** (in-group property *search* not built — saved-homes sourcing only, documented) |
| Blocking & reporting | `user_blocks` + `is_blocked_between()` wired into connection/message/invite insert policies; user report sheet (chat + profile entry points); listing reports from Phase 2 | **Genuine** |
| Admin & moderation | `is_admin` + escalation-guard trigger + admin RLS on both report tables, properties, profiles, verifications; console at `/admin` (hide property, suspend/reinstate, resolve/dismiss) | **Genuine** (UI gate cosmetic; RLS is enforcement) |
| Identity verification | Private `verification-docs` bucket (owner-folder + admin-read only), submission queue, signed-URL review, approval trigger flips `id_verified`, badge on profiles/groups | **Genuine, manual review** (no OCR/provider — deliberate, documented) |
| Notifications | DB triggers write `notifications` for 11 event types (no client INSERT grant); pure tested copy/routing module; inbox + bell badge + deep links; **push registration** in app (`push_tokens`), **sending is server-side** (Edge Function pattern in `docs/PRODUCTION.md` §3 — not deployed) | **Generation + inbox genuine; push delivery pending your server sender** |
| Push architecture | `registerPushToken` with honest states (Expo Go → unavailable, denied → denied, missing projectId → unavailable); `expo-notifications` plugin registered in `app.json` | **Registration genuine; delivery pending ops step** |

Also verified: **zero** `TODO`/`FIXME` in src; **no route renders the old `ComingSoon` placeholder** (component file remains, unused by routes — harmless dead code); no fabricated data anywhere (every empty state is explicit). Payments: **no payment code exists** — out of scope for Phases 1–5 by design.

**Partial-by-design (not defects):** push *sending*; scheduled visit reminders (only status-change notifications exist); in-group property search; server-side search ranking; OCR verification; hard auth-level bans (suspension is app-gate + discovery exclusion).

## 3. Security audit (static review of all 5 migrations)

- **RLS:** enabled on **28/28** public tables; `revoke all … from anon` on 28/28; authenticated grants match each table's policies. No table is exposed without policies.
- **SECURITY DEFINER:** 27 functions; **every one pins `set search_path = public`** (audited mechanically — the only "missing" hits are comments). Definer helpers are read-only membership/admin checks except: `enqueue_notification` (**execute revoked from `public` and `authenticated`** — trigger-only), `complete_onboarding` and `delete_my_account` (authenticated-only execute, both assert `auth.uid()` internally and write only the caller's rows), notification/verification triggers.
- **Privilege escalation:** `guard_profile_trust_columns` trigger pins `is_admin`/`id_verified`/`suspended_at` for non-admin callers — self-promotion via profile update is impossible; admin verifications/suspensions flow through `is_admin()` RLS + the same trigger's admin branch.
- **Storage:** `avatars` + `property-images` are public-read by design (listing photos) with owner-folder (`<uid>/…`) write policies; `verification-docs` is **private** (no public policy; select = owner-folder or admin). No bucket allows cross-user writes.
- **Secrets:** no `service_role` key or JWT anywhere in src/app/migrations (only a warning comment); `.env` gitignored; anon key is the only client credential, RLS-protected by design.
- **Abuse shapes checked:** notification forging (no INSERT grant), report-owner identity leakage (reporter-only + admin select), message-before-accept (DB gate), block bypass (policy-level, both directions), group last-admin removal (trigger), pending-invitation duplication (partial unique index), double-booking (half-open overlap trigger), onboarding partial writes (single-transaction RPC).

**Caveat:** policies were reviewed statically and their client mirrors unit-tested; they have **not been executed against a live Postgres**. First live session should run the per-phase checklists (each `docs/PHASE*_REPORT.md` §7) — especially negative tests (non-member access, blocked-pair attempts, non-admin queue reads must all fail server-side).

## 4. Testing audit (fresh re-runs on HEAD `9f86ea9` for this audit)

| Gate | Result |
|---|---|
| `tsc --noEmit` (strict) | ❌ **FAIL — 1 error (Finding F1 below)**; was green before a post-check accessibility edit in Phase 5 |
| ESLint | ✅ 0 problems |
| Jest | ✅ **17 suites, 135/135 tests** |
| expo-doctor | ✅ 20/20 |
| Exports (final Phase 5 code) | ✅ Android + iOS bundle (Hermes) |

Per-suite counts: compatibility 22 · marketplaceLogic 22 · groupCompatibility 13 · notificationCopy 12 · Components 9 · authRedirect 9 · reportQueue 7 · validation 7 · profileCompletion 6 · onboardingStore 5 · storage 5 · GroupCard 4 · VisitProposalCard 4 · CandidateCard 3 · PropertyCard 3 · NotificationRow 3 · VerifiedBadge 1.

**Coverage:** pure logic (engines, filters, copy/routing, queue shaping, validation, storage helpers) and component render/action wiring. **Not covered:** anything needing Supabase network/DB (all service network paths — by design they throw honest not-configured errors and are type-checked only), RLS policy execution, native modules (image picker, push, Realtime transport), on-device behaviour. Test doubles mock **native modules only** (Reanimated/SecureStore/AsyncStorage/Haptics/ExpoImage/lucide icons); no backend behaviour is faked in any test. External test dependencies: none beyond installed devDependencies (`jest-expo`, `@testing-library/react-native`).

## 5. Findings

- **F1 (fix before building on this): type defect in committed code.** `src/components/notifications/NotificationRow.tsx:105` — prop `accessibilityElements` does not exist on RN `View` types (TS2322). Runtime unaffected (Babel strips types; tests/exports pass), but `pnpm typecheck` is red at HEAD. One-line fix: remove that prop (keep `importantForAccessibility="no-hide-descendants"`). *Not applied — awaiting your approval per instructions.*
- **F2 (housekeeping):** `features/shared/ComingSoon.tsx` is now unused dead code. Harmless; delete whenever convenient.
- **F3 (ops):** no git remote exists; the bundle in §1 is the export. Push it to your GitHub to make it durable.
- **F4 (expected):** migrations unexecuted; push sending unbuilt; EAS project unlinked (`extra.eas.projectId` absent). All documented as your setup steps below — not code defects.

## 6. Handover

### Repository structure (200 tracked files)

```
zonest/
├── README.md  ZONEST_PHASE1_ASSESSMENT.md  .gitignore
├── package.json  pnpm-workspace.yaml  pnpm-lock.yaml
├── apps/mobile/                      # Expo app (@zonest/mobile, SDK 58)
│   ├── app/                          # 37 route files (tabs, auth, property/, group/, chat/, admin, blocked, verify…)
│   ├── src/                          # 128 files: theme, components/, features/, services/, lib/, constants/, types/
│   ├── assets/                       # 6 original brand PNGs (icon, adaptive icon, splash, favicon)
│   ├── app.json  eas.json  metro.config.js  babel.config.js  jest.config.js  tsconfig.json  eslint.config.js
│   └── .env.example
├── supabase/migrations/              # 5 SQL files (below)
└── docs/                             # SETUP_SUPABASE, PRODUCTION, PHASE1–5 reports, this audit
```

Feature map: `auth/` `onboarding/` `profile/` `dashboard/` `discover/` `properties/` (P2) `roommates/` (P3) `groups/` (P4) `trust/` `notifications/` `admin/` (P5) + `services/` (supabase, profile, property, engagement, listing, roommate, group, trust, notification, admin, analytics, storage).

### Migrations (apply in this exact order)

| # | File | Lines | Adds |
|---|---|---|---|
| 1 | `20261221000000_phase1_profiles.sql` | 171 | profiles, user_preferences, avatars bucket |
| 2 | `20261222000000_phase2_marketplace.sql` | 721 | properties+media, enquiries, slots, visits, reports, status guards, property-images bucket |
| 3 | `20261223000000_phase3_roommates.sql` | 232 | lifestyle_profiles, connections, messages + Realtime |
| 4 | `20261223000001_phase4_groups.sql` | 397 | housing_groups, members, invitations, shortlist, votes, visit proposals |
| 5 | `20261224000000_phase5_trust.sql` | 835 | trust columns+guard, blocks, user_reports, notifications+triggers, push_tokens, verification bucket+queue, analytics, last-admin guard, onboarding/delete RPCs |

### Environment variables (only two, both client-public)

`apps/mobile/.env` (gitignored; copy from `.env.example`):

```
EXPO_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-public-key-here
```

Never the `service_role` key. EAS/cloud builds read the same vars from EAS env/secrets, not from `.env` in git.

### Supabase setup (summary — full version in `docs/SETUP_SUPABASE.md`)

1. Create project at supabase.com (free tier OK for dev).
2. SQL Editor: run migrations 1→5 in order.
3. Settings → API: copy URL + anon key into `apps/mobile/.env`.
4. Auth → URL config: redirect allow-list `zonest://callback`, `zonest://reset-password` (+ Expo Go variants while testing in Expo Go).
5. First admin: sign up once, then `update public.profiles set is_admin = true where email = 'you@…';` in SQL Editor.
6. Recommended: custom SMTP before launch; PITR/backups tier decision (PRODUCTION.md §1).

### EAS development build (summary — details in `docs/PRODUCTION.md` §2)

```sh
npm i -g eas-cli            # once
eas login                   # your Expo account
cd apps/mobile && eas init  # links projectId into app.json (needed for Android push)
eas build -p android --profile development   # downloads an APK when done
```

Profiles exist: `development` (dev-client APK), `preview` (APK), `production` (AAB bundle). Push credentials (APNs key / FCM key) are added via `eas credentials` when you build — never commit them.

### Exact steps: install & test on your Android phone

**One-time on your computer**

1. Install **Node.js 22 LTS** (nodejs.org) and **Git**. (Corepack/pnpm: `corepack enable` if your Node build prompts — or `npm i -g pnpm`.)
2. Get the code: `git clone <your-github-url> zonest` **or** from the bundle: `git clone zonest-complete.bundle zonest && cd zonest && git checkout phase-5-trust`.
3. Supabase: create project → SQL Editor → run the 5 migration files in order → copy **Project URL** and **anon key** (Settings → API).
4. `cd zonest/apps/mobile && cp .env.example .env` → paste your URL + anon key.
5. From repo root: `pnpm install`.
6. (Optional) In SQL Editor, after signing up once in-app: promote yourself to admin (command above).

**Fastest test path — Expo Go (no build, no push)**

7. Install **Expo Go** from Play Store on the phone.
8. Computer: `pnpm start` (repo root). Phone and computer on the same Wi-Fi. Scan the QR in Expo Go.
9. Sign up → onboard → walk the tabs. To test multi-user flows, sign out/in with a second account on the same phone (slow but workable), or a second device/browser.

**Proper path — dev build (enables push registration + all native modules)**

10. `npm i -g eas-cli && eas login && cd apps/mobile && eas init`
11. `eas build -p android --profile development` → wait for the build → download the APK from the EAS link → install on phone (allow "install from unknown sources" for the browser/files app).
12. Computer: `pnpm start` again → open the ZONEST dev-client app → connect (scan QR / enter the Metro URL; use `npx expo start --tunnel` from `apps/mobile` if Wi-Fi isolation blocks it).
13. Run the checklists: `docs/PHASE5_REPORT.md` §7 first (trust/admin/notifications), then `PHASE4 §7`, `PHASE3 §7`, `PHASE2 §7` as time allows. Two accounts minimum; three + admin for the full Phase 4/5 scripts.

### Known limitations & outstanding production requirements

- **Push sending not deployed** — registration exists; build the Edge Function sender (PRODUCTION §3) + APNs/FCM credentials before claiming push works.
- **No live verification yet** — migrations unexecuted; RLS unproven against real Postgres; do the §7 checklists before inviting users.
- **Finding F1** (one-line tsc fix) should land before the next feature commit.
- Suspension is app-level (pair with Supabase Auth ban for hard bans); verification review is manual; analytics are client-emitted; discovery ranking pool is capped (60) and admin queues capped (100/50) — all documented scale-up points.
- Store requirements pending: privacy-policy URL, Play data-safety declarations (incl. ID documents), account-deletion web URL, production signing/store accounts, custom SMTP, backup/PITR decision, optional Sentry.

---

*Audit performed read-only on HEAD `9f86ea9`. The only files created by this audit are this document and `/home/user/zonest-complete.bundle`. No project files were deleted or overwritten. Stopping here for your approval before any further changes.*

---

## Addendum — resolution (same day, on your "fix everything and complete the project" instruction)

All findings resolved; the project is now complete in code and merged to `main`. Fresh gates on the fixed tree listed below.

| Finding | Resolution |
|---|---|
| **F1** `tsc` red — invalid `accessibilityElements` prop (`NotificationRow.tsx:105`) | Removed the prop (kept `importantForAccessibility="no-hide-descendants"`). `tsc --noEmit` (strict) now passes. |
| **F2** unused `ComingSoon.tsx` dead code | Verified zero imports anywhere, deleted the file (its now-empty `features/shared/` directory goes with it). |
| **F4** push *sending* unbuilt | **Implemented end-to-end.** (a) Server: `supabase/functions/send-push/index.ts` — authenticated Edge Function (webhook-secret header or service-role bearer, `--no-verify-jwt` deploy), DB-webhook/direct invocation, copy ported from the tested `notificationCopy.ts`, Expo Push API in chunks of 100, dead tokens pruned on `DeviceNotRegistered`, tokens never logged. Deploy + Database-Webhook steps: `supabase/functions/send-push/README.md` and `docs/PRODUCTION.md` §3 (rewritten from sketch to runbook). (b) App: Android channel `zonest-default` is now created at registration (`notificationService.PUSH_ANDROID_CHANNEL_ID` — Android drops pushes to a missing channel), and a root push-tap listener (`usePushNavigation`) deep-links taps through the same tested routing as the inbox. New pure, tested mapping `notificationRouteFromPushData` (+4 tests: chat/group deep links, nested-payload mirror, malformed-data → nowhere). |
| **F3** no git remote | Still yours to do (needs your GitHub credentials) — the regenerated `zonest-complete.bundle` now includes everything through the merged `main` (see §1 commands; push with `git push origin --all`). |

**Gates on the fixed tree (re-run fresh):** `tsc --noEmit` ✅ · ESLint ✅ 0 errors / 0 warnings · Jest ✅ **17 suites, 139/139** (135 + 4 new push-routing tests) · expo-doctor ✅ 20/20 · Edge Function TypeScript syntax-checked via transpiler ✅ (Deno runtime itself needs your Supabase project to execute).

**Branch state:** fixes committed on `phase-5-trust`, then fast-forward merged into `main` — `main` is now the complete project. Phase branches kept for history.

**Still ops-only (cannot be done from the sandbox, unchanged):** create the Supabase project and apply migrations 1→5, first-admin SQL, `eas init` (writes `extra.eas.projectId`), APNs/FCM credentials via `eas credentials`, deploy `send-push` + create the Database Webhook, custom SMTP, privacy-policy/data-safety/account-deletion URLs, store signing. Exact steps: `docs/PRODUCTION.md` + function README above. Nothing here needs code changes — the codebase is finished; what remains is connecting your accounts.
