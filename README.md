# ZONEST

**Find your home. Find your people.**

A broker-free rental marketplace with intelligent roommate discovery —
native Android and iOS apps (React Native + Expo, shared TypeScript
codebase) backed by Supabase (PostgreSQL, Auth, Storage, Realtime).
Initial market: Parul University / Vadodara, Gujarat, expanding from
there.

> **Status: Phase 5 (trust & safety, admin moderation, ID
> verification, notifications + push registration, analytics,
> production hardening) is implemented and headless-tested on
> branch `phase-5-trust`. All five phases are now built. See
> `docs/PHASE5_REPORT.md` and `docs/PRODUCTION.md` for the gate
> report and go-live checklist.**

## Repository layout

```
ZONEST/
├── apps/mobile/          # the Expo app (Expo Router file-based routes in app/)
│   ├── app/              # routes: (auth) (onboarding) (tabs) settings/…
│   ├── src/              # theme, components, features, services, stores, lib
│   ├── assets/           # original app icon / adaptive icon / splash (generated)
│   ├── eas.json          # development / preview / production build profiles
│   └── .env.example      # public Supabase config template (copy to .env)
├── supabase/migrations/  # version-controlled SQL, Phases 1–5 (apply in order)
├── supabase/functions/   # send-push Edge Function (remote-push sender)
├── docs/                 # setup guides + phase reports
├── pnpm-workspace.yaml
└── package.json          # workspace root (scripts delegate to @zonest/mobile)
```

`packages/shared-*` (compatibility engine etc.) are created in the
phase that introduces real shared logic (Phase 3), per the pragmatic-
monorepo decision — no empty package scaffolding.

## Prerequisites

- **Node.js ≥ 22.13** (React Native 0.88 packages declare
  `^22.13 || ^24.3 || >=26` engines; Node 20 is too old for SDK 58).
- **pnpm** — `corepack enable` (the repo pins `pnpm@12.30.1` via
  `packageManager`).
- Android: Expo Go app (quick UI checks) and/or an EAS Development
  Build APK (real native behaviour). iOS builds need EAS cloud build
  (no Mac required) + an Apple Developer account for distribution.

## Install & run

```sh
git clone <this-repo> ZONEST && cd ZONEST
corepack enable
pnpm install

# 1) Configure the backend (see docs/SETUP_SUPABASE.md — 10 minutes)
cp apps/mobile/.env.example apps/mobile/.env
#    edit apps/mobile/.env: EXPO_PUBLIC_SUPABASE_URL + EXPO_PUBLIC_SUPABASE_ANON_KEY

# 2) Run with Expo Go (scan the QR with the Expo Go Android app)
pnpm start
#    └─ from apps/mobile:  pnpm start | pnpm android | pnpm ios

# Or run the app in a browser
pnpm web

# 3) Or install an EAS development build (first time only, needs a free
#    Expo account): from apps/mobile
npm i -g eas-cli            # or use npx eas-cli
eas login
eas init                    # links this app, writes extra.eas.projectId
eas build -p android --profile development
#    install the resulting APK, then start the Metro dev server:
npx expo start --dev-client
```

Without `.env` values the app runs in an explicit **"Backend not
configured yet"** state: every screen renders, auth submit is disabled
with an explanation, and nothing pretends to sign in. That state is
deliberate — there is no demo/mock backend anywhere in the app.

## Quality gates

```sh
pnpm typecheck   # tsc --noEmit, strict + noUncheckedIndexedAccess
pnpm lint        # eslint (eslint-config-expo flat config)
pnpm test        # jest-expo + React Native Testing Library (41 tests)
npx expo-doctor  # from apps/mobile — SDK config/dependency checks (20/20)
```

Headless bundle verification (no device needed):

```sh
cd apps/mobile
npx expo export --platform android   # Metro -> Hermes .hbc bundle
npx expo export --platform ios
```

## Architecture (Phase 1)

- **Navigation:** Expo Router typed routes. `app/_layout.tsx` is the
  auth gate: restore session → load profile → `welcome` (signed out) /
  `onboarding` (signed in, incomplete) / `(tabs)` (complete). Tabs:
  Home · Discover · Roommates · Groups · Profile (custom animated tab
  bar; Discover/Roommates/Groups are honest "coming in Phase N" shells
  until their phases ship — no fake listings or people, ever).
- **State:** TanStack Query for server state (profiles/preferences),
  Zustand for session + onboarding draft, React Hook Form + Zod for
  forms (validated on client; Postgres checks + RLS enforce on server).
- **Auth:** Supabase email/password (register, login, logout, reset,
  email-confirmation + recovery deep links, session restore). Tokens
  live in the device keychain/keystore via a **chunked SecureStore
  adapter** (`src/services/storage.ts`) on native; browser sessions use
  browser storage because SecureStore is native-only. SecureStore caps
  values at ~2 KB and a Supabase session exceeds that, so native values
  are split across chunk keys with the count written last.
- **Design system:** typed design tokens (`src/theme/tokens.ts` —
  midnight ink, off-white, electric cyan/teal, indigo-violet gradient),
  dark-first with light/system modes persisted on-device, Space
  Grotesk (display) + Manrope (body) via Google Fonts (OFL),
  Reanimated micro-interactions with reduced-motion support, Lucide
  icons only, original ZONEST pin/home/connection mark.
- **Backend:** `supabase/migrations/20261221000000_phase1_profiles.sql`
  — `profiles` + `user_preferences` with RLS own-row policies and a
  public-read/`avatars` bucket restricted to owner-folder writes.

## Secrets rule

Only the Supabase **anon** key (public by design; RLS protects data)
ships in the client, via `EXPO_PUBLIC_*` env vars in the git-ignored
`apps/mobile/.env`. The `service_role` key must **never** be committed,
bundled, or pasted into chat — privileged operations belong on a
trusted server (Phase 5).

## Roadmap (phase-gated — one phase per explicit approval)

| Phase | Scope | Status |
|---|---|---|
| 1 | Foundation, branding, onboarding, authentication | ✅ Implemented + headless-tested; device/Supabase verification pending (see report) |
| 2 | Broker-free rental marketplace | ✅ Implemented + headless-tested (branch `phase-2-marketplace`); device/Supabase verification pending (see report) |
| 3 | Roommate discovery + compatibility engine + messaging | ✅ Implemented + headless-tested (branch `phase-3-roommates`); device/Supabase verification pending (see report) |
| 4 | Group housing + collective discovery | ✅ Implemented + headless-tested (branch `phase-4-groups`); device/Supabase verification pending (see report) |
| 5 | Trust, safety, admin, notifications, production | ✅ Implemented + headless-tested (branch `phase-5-trust`); device/Supabase verification pending (see report) |

Changing the bundle ID (`com.zonest.app` in `app.json`) is easy now
and painful after store listings/dev-builds exist — change it before
first store submission if ever needed, everywhere (`ios.bundleIdentifier`,
`android.package`, EAS).
