# ZONEST — Phase 1 Completion Report

**Phase:** 1 of 5 — Foundation, branding, onboarding and authentication
**Gate status:** ⛔ STOPPED after Phase 1, awaiting explicit approval for Phase 2.
**Date:** 2026-12-21 · **Git:** `b040731` scaffold → `7cb217f` Phase 1 feature checkpoint (+ this docs commit on top — see `git log`).

> **Honest headline:** Phase 1 is fully implemented and passes every
> verification that can run in a headless Linux sandbox (typecheck,
> lint, 41 unit/component tests, `expo-doctor` 20/20, real Metro
> bundles exported for Android **and** iOS). It has **not** yet been
> run on a physical device, and live Supabase auth has **not** been
> exercised — both need things only you can provide (a Supabase
> project and your phone). Those items are listed under
> "Implemented, requiring external configuration", never upgraded to
> "tested".

---

## A. Completed and tested (headless)

| Area | Evidence |
|---|---|
| Expo project + monorepo | `create-expo-app` blank-typescript (SDK 58), pnpm workspace root + `apps/mobile`, deps pinned via `expo install` (compatible versions, not guesses) |
| Config check | `expo-doctor`: **20/20 checks passed** (re-run after fixing the SDK 58 `splash` → plugin change it caught) · `expo install --check`: up to date |
| TypeScript | `tsc --noEmit` (strict + `noUncheckedIndexedAccess`): **0 errors** |
| Lint | `eslint .` (eslint-config-expo flat): **clean**. Note: ESLint was pinned to **9.39.5** — ESLint 10 breaks the config's `eslint-plugin-react` (verified crash), Expo's peer range predates it |
| Unit/component tests | **41 passed / 6 suites**: validation (7), auth routing + deep-link parsing (9), chunked SecureStore (5), profile completion/greeting (6), onboarding store + completion payload (5), components Button/TextField/SelectorCard/Avatar (9) |
| Metro bundling | `expo export --platform android` ✅ 4,267 modules → Hermes `.hbc` 8.6 MB · `expo export --platform ios` ✅ 4,271 modules · Both bundles contain the full route tree, fonts, SVG, Reanimated/Worklets Babel pipeline |
| Secrets scan | Grep for `service_role`/JWT patterns over app+SQL: only instructional comments — no keys anywhere |

## B. Implemented, requiring external configuration (code complete, not live-verified)

1. **Supabase Auth** — register/login/logout/password-reset/email-confirmation implemented against the real Supabase API (`src/features/auth/authStore.ts`). Needs your project URL + anon key in `apps/mobile/.env` (guide: `docs/SETUP_SUPABASE.md`), then run the device smoke checklist in that guide §5.
2. **Database** — migration authored and reviewed, **not yet applied** to any project (none exists yet). Apply via SQL editor or `supabase db push`.
3. **Session persistence on device** — chunked SecureStore adapter is unit-tested against an in-memory store enforcing the real ~2 KB slot limit; on-device keychain behaviour needs the dev-build check.
4. **Avatar uploads** — code paths to the `avatars` bucket (owner-folder write policies in the migration) activate once the migration is applied; upload failure surfaces honestly and never fakes a URL.
5. **EAS builds** — `eas.json` profiles are written (development APK / preview APK / production AAB). First cloud build needs your Expo account: `eas login && eas init && eas build -p android --profile development`. No build has been run (no credentials exist in this environment) and nothing has been submitted anywhere.
6. **Password-reset / confirmation deep links** — route handlers (`callback`, `reset-password`) are implemented and the token parser is unit-tested; the Supabase redirect allow-list must be added in your dashboard (exact URLs in the setup guide).

## C. Partially implemented / known limitations

- **No device or simulator verification was possible in the sandbox** (no Android SDK/emulator/Xcode, Linux only). Visual polish, gesture feel, keyboard behaviour, cutouts, haptics and animations still need your eyes on a phone — checklist in § Manual verification below. iOS is verified only to JS-bundle level; a native iOS build needs EAS + a Mac/Apple account later.
- **Font payload:** Metro currently bundles every weight shipped by the Google-Fonts packages (~10 TTFs), not only the 7 used. Cosmetic for Phase 1; Phase 5 performance pass should switch to per-weight imports.
- **Onboarding completion writes** profile then preferences as two sequential client calls (not one transaction). A server function (Phase 5 hardening) can make it atomic; failures today leave a resumable draft and an honest error, never a false "saved".
- **Picked photos** live in the OS image cache until upload-on-save; if the cache is cleared mid-onboarding the completion screen warns the photo couldn't be uploaded (all other data still saves).
- **Push notifications:** architecture only in Phase 1 (per spec) — Expo Go cannot receive push at all; token registration arrives with the dev build + Phase 5.

## D. Not implemented (by phase design)

Phase 2 marketplace/search/listings/enquiries/visits · Phase 3 roommate profiles/compatibility/messaging/connections · Phase 4 groups/shortlists/voting · Phase 5 verification/moderation/admin/push/analytics/production hardening. Discover/Roommates/Groups tabs and the Notifications/Saved screens are explicit "coming in Phase N" shells — with **zero** fabricated listings, people, scores or activity anywhere in the app.

---

## 1. Project structure

```
apps/mobile/
├── app/                     # Expo Router routes (21 files, §13)
│   ├── _layout.tsx          # providers + auth gate (session → profile → route decision)
│   ├── (auth)/ (onboarding)/ (tabs)/
│   ├── settings.tsx, settings/edit-profile.tsx, notifications.tsx, saved.tsx, +not-found.tsx
├── src/
│   ├── theme/               # tokens.ts (colours/type/spacing/shadows) + ThemeContext (dark/light/system, persisted)
│   ├── components/ui/       # ZText, Button, TextField, Card/SelectorCard/Chip, Screen/ScreenHeader, SegmentedControl, ProgressSteps, Skeleton, EmptyState
│   ├── components/brand/    # LogoMark/Logo (SVG pin+home+node mark)
│   ├── components/shared/   # Avatar (initials fallback, no stock photos), IconButton (badge only when >0)
│   ├── features/            # auth, onboarding, dashboard, profile, shared (ComingSoon)
│   ├── services/            # supabase client, chunked SecureStore storage, profileService (incl. avatar upload)
│   ├── constants/           # config (env, bundle id, scheme) + onboarding option sets
│   ├── lib/validation.ts    # all Zod schemas (auth, onboarding steps, edit-profile)
│   └── test/setup.ts        # Jest native-module mocks (documented, no backend fakery)
├── assets/                  # icon.png, android-icon-*.png, splash.png — original generated artwork
├── app.json  eas.json  babel.config.js  metro.config.js  jest.config.js  eslint.config.js
supabase/migrations/20261221000000_phase1_profiles.sql
docs/SETUP_SUPABASE.md · docs/PHASE1_REPORT.md · README.md
```

## 2–4. Versions, navigation, design & animation systems

- **Expo SDK 58.1.4** · React Native **0.88.2** · React **19.3.0** · TypeScript **6.0.3** (strict) · Expo Router **58.1.1** · Reanimated **4.7.1** + Worklets **0.13.3** (Babel plugin last, per SDK 58) · Gesture Handler 3.3.0 · `@supabase/supabase-js` 2.120.1 · TanStack Query 5.108.9 · Zustand 5.1.0 · React Hook Form 7.94 + Zod 4.6.7 · lucide-react-native 1.94 (+ react-native-svg 15.16) · Expo Image/Font/Haptics/SecureStore/Splash/Linking/ImagePicker/LinearGradient · Jest 30.5 + jest-expo 58 + RNTL 14.1 · ESLint **9.39.5** (see §A note). Full pinned list: `apps/mobile/package.json`.
- **Navigation:** typed Expo Router routes; root gate decides welcome/onboarding/tabs from session + `onboarding_completed_at` (no redirect loops; recovery/confirmation deep links own their flow); custom floating tab bar (Home/Discover/Roommates/Groups/Profile) with animated active pill, ≥48pt targets, safe-area insets, content clears the bar; scheme `zonest://`, bundle `com.zonest.app` (change before any store listing if ever needed).
- **Design system:** token-driven (StyleSheet, per approved decision — NativeWind not used). Midnight `#070B14` dark-first theme + light + system, persisted; cyan/teal/indigo-violet brand gradient; Space Grotesk display + Manrope body; components have defined default/pressed/focused/disabled/loading/error states; screen-reader labels, live-region errors, reduced-motion respected (Reanimated `useReducedMotion`).
- **Animation:** Reanimated entering/spring micro-interactions (button press scale, tab selection, welcome floating cards, onboarding step transitions), haptics only on meaningful successes (sign-in/register/complete), no continuous loops on hidden screens.

## 5–7. Authentication, onboarding, dashboard/profile

- **Auth:** email/password register (name+email+password+confirm, Zod strength rules, friendly error mapping), login (visibility toggle), logout with confirmation, forgot/reset (recovery deep link → `auth.updateUser`), email-confirmation state handled honestly (no fake session), session restore via chunked SecureStore, `onAuthStateChange` listener with cleanup, protected-route gate. Google/Apple buttons: **not present** (spec: no simulated provider buttons).
- **Onboarding (5 steps):** ① basic profile (+optional photo/phone/intro) ② intention multi-select (5 visual cards) ③ city/locality/budget/move-in/accommodation (optional, skippable) ④ review with per-section edit jumps ⑤ completion → dashboard. Draft persists on-device across restarts (resume), hydrates from server profile when the local draft is empty, writes `profiles` + `user_preferences` only at completion. The full Phase-3 roommate questionnaire and owner-listing fields are deliberately **not** here.
- **Dashboard:** time-aware greeting with the user's real first name, honest profile-completion ring (computed from stored fields only), three pillar quick-actions labelled with their phase, intent summary from real preferences, saved-homes entry, and an empty recent-activity state (no invented activity).
- **Profile/settings:** avatar/name/email/city/intro, completion checklist, edit-profile (incl. real photo upload), appearance setting (Light/Dark/System), account email-confirmation status, sign-out everywhere required, privacy explainer (Phase 3/5 controls honestly labelled as such).

## 8–12. Supabase, database, RLS, storage, routes

- **Tables:** `public.profiles` (id→auth.users, email, name, phone, city, avatar_url, intro≤280, `onboarding_completed_at`) and `public.user_preferences` (unique user_id, intentions[], preferred city/locality, budget min/max with `min≤max` check, move-in, accommodation type). `updated_at` via trigger.
- **RLS (enabled on both tables):** own-row SELECT/INSERT/UPDATE/DELETE for `authenticated` (`auth.uid() = id`/`user_id`); all grants revoked from `anon`. Client holds only the anon key — these policies are the boundary.
- **Storage:** bucket `avatars` (public read; INSERT/UPDATE/DELETE only into your own `<auth.uid()>/…` folder via `storage.foldername` check).
- **Routes:** `/` tabs home · `/discover` `/roommates` `/groups` (Phase shells) · `/profile` · `/welcome` `/login` `/register` `/forgot-password` `/reset-password` `/callback` · `/onboarding` · `/settings` `/settings/edit-profile` `/notifications` `/saved` · `+not-found`.

## 13. Tests performed (exact)

```
tsc --noEmit ................ 0 errors (strict)
eslint . .................... clean (0 errors, 0 warnings)
jest --ci ................... 6 suites, 41/41 passed
expo-doctor ................. 20/20 passed
expo install --check ........ Dependencies are up to date
expo export (android) ....... bundled 4,267 modules, Hermes .hbc exported
expo export (ios) ........... bundled 4,271 modules, Hermes .hbc exported
secrets grep ................ no keys in repo/app (comments only)
```

Not run (cannot run here, not claimed): Android/iOS native builds, emulator/device flows, Maestro E2E, live Supabase register/login/reset/photo-upload, RLS penetration checks against a real project. The unit suite *does* cover the pure logic those flows depend on (routing decisions, token parsing, chunked storage round-trips >6 KB, all form schemas, completion math).

## 14. Manual verification requested from you (device, ~15 min)

1. `corepack enable && pnpm install`, create `apps/mobile/.env` (setup guide), `pnpm start`, scan QR in **Expo Go**.
2. Welcome screen: headline/artwork render, both CTAs navigate; login/register show the "backend configured" state correctly once `.env` is set (submit **disabled** before that — by design).
3. Register → confirm email → onboarding (kill app mid-flow: draft resumes) → dashboard greeting uses your name → profile shows real completion %.
4. Edit profile: change photo → save → photo persists after force-stop/relaunch (this is the SecureStore chunking + storage proof).
5. Theme: Settings → Light (everything re-themes, still readable) → Dark → System; relaunch keeps choice.
6. Sign out → back at welcome; wrong-password login shows the friendly error; forgot-password email link opens `reset-password` in-app.
7. Optional but recommended: EAS development build (`eas login && eas init && eas build -p android --profile development`), install APK, run `npx expo start --dev-client`, repeat 3–5 — haptics/animations/gestures are only meaningful natively.

## 15. Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `EXPO_PUBLIC_SUPABASE_URL` | For live auth/data | Your project URL (`apps/mobile/.env`) |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | For live auth/data | Anon (public) key — safe in client **because** of RLS. Never the service_role key |

## 16. EAS configuration

`apps/mobile/eas.json`: **development** (dev-client, internal, Android APK), **preview** (internal APK), **production** (auto-increment, Android AAB, iOS submit manual). `extra.eas.projectId` is intentionally absent until you run `eas init` with your Expo account — no credentials or project IDs were invented. Nothing has been built, submitted, or published.

## 17. Exact commands

```sh
# install (Node ≥22.13 + pnpm via corepack)
pnpm install
cp apps/mobile/.env.example apps/mobile/.env   # then fill Supabase values

# run
pnpm start                                     # Metro (Expo Go QR)
cd apps/mobile && npx expo start --dev-client  # after installing a dev build

# verify
pnpm typecheck && pnpm lint && pnpm test
cd apps/mobile && npx expo-doctor
```

---

**⏸ STOP — Phase 1 gate.** Reply with approval (and ideally your device smoke-test notes) to proceed to **Phase 2: the broker-free rental marketplace**. Phase 2 will not start on silence.
