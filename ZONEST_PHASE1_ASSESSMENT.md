# ZONEST — GATE 0 ASSESSMENT & PHASE 1 PROPOSAL

**Status:** ⛔ NO APPLICATION CODE WRITTEN YET — awaiting your explicit approval
**Date:** 2026-12-21 (Asia/Calcutta) · **Location context:** Ahmedabad, Gujarat · Initial market: Parul University / Vadodara
**Per your instructions:** Inspect first → present plan + blockers → STOP. One phase at a time. No deploy/publish/submit.

---

## 1. Environment audit (actually checked, not assumed)

| Item | Found | Implication |
|---|---|---|
| Workspace `/home/user` | **Empty.** No `package.json`, no `app.json`, not a Git repo | Greenfield build. Nothing to preserve/overwrite. |
| OS | Debian 13 (Linux x86_64) sandbox | iOS builds/simulator impossible here (no Xcode/macOS). iOS = EAS cloud build only. |
| Node / npm | Node **v20.20.2**, npm 10.8.2 | ✅ Meets Expo requirements. (Registry notice: npm 12 exists; not required.) |
| pnpm / yarn | Not installed | Enable via `corepack enable` / `npm i -g pnpm` at scaffold time — no blocker. |
| Expo / EAS CLI | Not installed globally | Normal — will be project-local (`npx expo`, `eas-cli` devDep). |
| Git | **2.47.3** present, no repo yet | I'll `git init` + checkpoint commits per phase (after your approval). |
| Java | OpenJDK **21.0.13** | Present, but unused without Android SDK. |
| Android SDK / adb / emulator | **None.** `ANDROID_HOME` unset | ❌ Cannot do local Android Gradle builds or emulator tests in this sandbox. Android testing = EAS cloud APK/AAB + your physical phone. |
| Xcode / CocoaPods | None (Linux) | iOS verification only via EAS Build / your Mac. |
| Docker / Supabase CLI | None | Local Supabase stack cannot run here. Cloud Supabase project is the practical path. |
| Resources | 20 GB disk, **1.9 GB RAM, 2 cores** | ⚠️ Metro bundling will work for Phase 1 but is tight; full monorepo tooling (Turborepo etc.) adds risk for no Phase-1 benefit. |
| npm registry (live check today) | Expo `latest` = **SDK 58.1.4**, `expo-router` 58.1.1, React 19.3.1, RN 0.89.1, `@supabase/supabase-js` 2.120.1, `nativewind` 4.2.7 | Ecosystem is moving fast. I will **not hand-pin guessed versions** — scaffold with `create-expo-app` (which pins a compatible set), then run `npx expo install --check` / `npx expo-doctor` and document exact versions in the Phase 1 report. |

## 2. Blockers & essential configuration I need from you

These are not optional niceties — auth, builds, and device testing cannot be honestly claimed complete without them:

1. **Supabase project (blocks real auth testing)**
   - A free-tier project at supabase.com with: project URL + **anon (public) key**, Email auth enabled.
   - ⚠️ I need only the URL + anon key (client-safe, go in `.env` as `EXPO_PUBLIC_*`). **Never** send me the `service_role` key — it must never enter this repo or the app bundle.
   - You will also toggle dashboard settings I can't: Auth → confirm-email on/off, redirect URL allow-list for deep links (`zonest://...`), and run/apply the SQL migrations I author (or give the project CLI access instructions — your choice, I'll document both).
   - *If you have no project yet:* I can build all integration code + migrations now, with a clear "Supabase not configured" state, and we wire credentials before the auth test step. I will not fake a login.

2. **Expo account (blocks EAS dev builds)**
   - Free expo.dev account + `eas login` on your side / access token for cloud builds. Without it, you can still run via Expo Go (see §5 limits).

3. **A physical Android phone for testing (blocks device verification)**
   - Simulator/emulator verification is impossible in this sandbox, and you rightly require real-device testing. Plan: EAS **Development Build** APK sideloaded on your phone.

4. **Later-phase accounts (not needed for Phase 1, listed so nothing surprises us)**
   - Apple Developer Program ($99/yr) for iOS/App Store; Google Play Console ($25 one-time) for AAB release. EAS well before that.

5. **Git identity** — name/email for checkpoint commits (or "commit as-is" — I'll ask if needed at init).

## 3. Technical conflicts / risks I found in the spec (flagged honestly)

| # | Issue | My proposed handling |
|---|---|---|
| R1 | **Expo SecureStore 2 KB/value limit** vs Supabase session size. Spec says use SecureStore "where suitable" — a Supabase session JSON often exceeds 2,048 bytes and would silently truncate/fail. | Custom **chunked SecureStore storage adapter** (split session across keys, reassemble on read) — no insecure AsyncStorage for tokens, no extra dependency. Needs your approval as a named deviation. |
| R2 | **Push notifications don't work in Expo Go** (removed in SDK 53+), nor do custom dev builds' native modules. | Phase 1 includes notification *architecture + permission flow*; real push token registration is tested on the EAS dev build. Listed as limitation until then, not faked. |
| R3 | **Full monorepo day-one** (apps/ + 4 packages + pnpm + Metro watchFolders) in a 1.9 GB sandbox = high failure surface, zero Phase-1 user value. Spec itself says "do not create hundreds of empty folders." | Pragmatic monorepo (see §4) — structure mirrors the spec, packages graduate to real workspace packages when Phase 2/3 logic lands (compatibility engine = `packages/shared-logic` in Phase 3). |
| R4 | **NativeWind v4** needs Tailwind v3 + delicate Babel/Metro/Reanimated plugin ordering; className-based theming fights a token-driven dark/light system. Spec allows "or a well-maintained equivalent" and StyleSheet "where it offers better control." | Recommend **typed design-token + StyleSheet system** (full control of premium look, theme switching via context, zero Tailwind-reset surprises). Needs your approval. |
| R5 | SDK 58 is brand-new latest; some libs lag newest SDKs. | Scaffold-pinned versions + `expo-doctor` + install --check; if a lib lags, fall back one SDK with documented reason rather than shipping broken deps. |
| R6 | RAM/OOM during Metro + Jest. | Lean deps in Phase 1, no Turborepo, Jest scoped to unit/component tests; Maestro E2E documented as device-side checklist (cannot run headless here — will not claim otherwise). |
| R7 | Email confirmation / password-reset deep links depend on Supabase dashboard redirect config. | Documented step-by-step in README + `.env.example`; code handles unverified-session state gracefully either way. |

## 4. Proposed Phase 1 architecture (for your approval)

**Stack (scaffold-pinned, verified with expo-doctor):** Expo SDK (latest stable at scaffold) · React Native · TypeScript strict · Expo Router (file-based, typed routes) · Reanimated + Gesture Handler · TanStack Query · Zustand (session/UI state only) · React Hook Form + Zod · `@supabase/supabase-js` · Expo Image / Font / Haptics / SecureStore / Linking · Jest + React Native Testing Library.

**Repo shape (pragmatic monorepo — mirrors your spec):**
```
ZONEST/
├── apps/mobile/            # the Expo app (app/, src: components, features, hooks, stores, services, theme, types, constants, assets)
├── packages/               # created only when logic is real (shared-types Phase 1 if needed; shared-logic in Phase 3)
├── supabase/migrations/    # version-controlled SQL (Phase 1: profiles + preferences + RLS)
├── docs/                   # README, SETUP_SUPABASE.md, BUILD.md
├── .env.example            # EXPO_PUBLIC_SUPABASE_URL / ANON_KEY placeholders only
├── pnpm-workspace.yaml     # if you approve workspace route
└── package.json
```

**Design system (Phase 1 deliverable):** Original ZONEST logo mark (geometric location/home/connection symbol, SVG component + generated 1024px app icon/adaptive icon/splash) · colour tokens (midnight navy/ink, off-white, electric cyan/teal, indigo-violet gradient, warm highlight) · Space Grotesk display + Manrope body (@expo-google-fonts, OFL) · dark-first theme with light/system modes persisted · reusable components with defined states (Button, Input, SearchField, Card, Chip/SelectorCard, BottomSheet, Dialog, Toast, Skeleton, Empty/Error states, Progress) · Lucide icons only · Reanimated micro-interactions + haptics sparingly + reduced-motion respected · custom animated tab bar (Home, Discover, Roommates, Groups, Profile — Discover/Roommates/Groups as honest "coming in Phase N" shells in Phase 1, no fake data).

**Navigation:** Expo Router groups `(auth)` welcome/login/register/forgot-password · `(onboarding)` 5 steps (basic profile → intention multi-select → accommodation context → review → completion) with resumable persisted draft · `(tabs)` dashboard shell · protected-route guard via auth state (no redirect loops) · deep-link scheme `zonest://` registered from day 1.

**Backend (Phase 1 only):** Supabase Auth (email/password, register/login/logout/reset, session restore via chunked SecureStore adapter, auth-state listener) · Postgres `profiles` + `user_preferences` (+ `onboarding_state` handling) with **RLS from day 1** (own-row only) · storage bucket design documented, created in Phase 2 with property media. No Phase 2/3 tables yet — schema evolves by migration.

**Dashboard/Profile (Phase 1):** Personalised greeting with real name, profile-completion ring, quick actions to the three pillars (honest states), theme switcher, edit profile, sign-out with confirmation. No fabricated activity/notifications.

**Quality gates before I call Phase 1 done:** `tsc --strict` clean · ESLint clean · Jest component/unit tests pass · `expo-doctor` clean · app launches (via your dev build / Expo Go per your choice) · manual device checklist executed with you. Git checkpoint commit at green.

**Explicitly NOT in Phase 1:** marketplace, search, roommate matching, messaging, groups, payments, admin, App Store submission. Phase 2 starts only on your explicit approval after the Phase 1 report.

## 5. What I need you to decide now (4 questions, via the prompt that follows)

1. Supabase: project ready / not yet / local?
2. Repo shape: pragmatic monorepo (recommended) vs single-app-at-root vs full-spec packages day one?
3. Styling: token StyleSheet system (recommended) vs NativeWind v4?
4. Device testing: EAS dev build on your Android (recommended) vs Expo Go only vs both?

## 6. Decisions locked (2026-12-21 § answers)

| Decision | Your choice | Consequence |
|---|---|---|
| Supabase | **No project yet — build code first** | All auth/profile code + `supabase/migrations/` SQL + RLS written now; app shows explicit "backend not configured" state (no fake login). Real register/login testing happens only after you create a free project and add `EXPO_PUBLIC_SUPABASE_URL` + anon key to a local `.env`. Never share the `service_role` key here or commit it. |
| Repo structure | **Pragmatic monorepo** | `apps/mobile/` (Expo app) + `supabase/migrations/` + `docs/` now; `packages/shared-*` created when real logic lands (Phase 3 compatibility engine). pnpm workspace, no Turborepo in Phase 1. |
| Styling | **Design-token StyleSheet system** | Typed tokens + theme context (dark/light/system, persisted). NativeWind not used in Phase 1; revisit only with documented reason. |
| Device testing | **Both: Expo Go + EAS dev build** | Expo Go = quick UI checks by you. EAS Development Build APK = real native verification. Requires your free Expo account (`eas login`) before first dev build — I cannot create cloud builds without it, and will say so plainly if blocked. |

### What you can do in parallel (no secrets in chat)
1. Create a free Supabase project (any close region, e.g. Mumbai/South Asia if offered) → copy Project URL + anon key into your local `.env` later (template: `.env.example` in Phase 1).
2. Create a free Expo account at expo.dev.
3. Keep an Android phone handy for Expo Go QR + dev-build APK sideload.

## 7. Next step — awaiting explicit approval

On your **"Proceed with Phase 1"**, first checkpoint will be (in order, each tested before moving on):
1. `git init` + pnpm workspace + `create-expo-app` scaffold in `apps/mobile/` + `expo-doctor` clean · commit `chore: scaffold expo workspace`
2. TypeScript strict + ESLint + Jest/RNTL harness green · commit
3. Brand assets (logo SVG, app icon, splash) + design-token theme system + core UI components · commit
4. Expo Router navigation shell + custom tab bar + welcome/onboarding UI · commit
5. Supabase client (chunked SecureStore adapter) + auth screens + protected routes + `profiles` migration with RLS (authored, applied when your project exists) · commit
6. Dashboard/profile/settings shell + theme switching · commit
7. Full gate: typecheck + lint + tests + launch… then **Phase 1 Completion Report (§23 of spec) and STOP.**

— End of Gate 0 assessment. Decisions locked above; awaiting explicit "Proceed with Phase 1".
