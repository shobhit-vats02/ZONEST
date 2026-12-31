# ZONEST — Phase 1 Architecture & Transformation Audit

**Date:** 2026-12-30  
**Scope:** Read-only repository audit; no application files changed.  
**Repository state:** `main` at `bba2e98`, clean working tree.

## Executive verdict

ZONEST already has a substantial, coherent implementation. It is not a prototype with only a polished shell: the Expo app covers authentication, onboarding, properties, enquiries, visits, roommate matching and chat, housing groups, trust and safety, admin tooling, notifications and analytics, backed by five Supabase migrations. The main remaining problem is that the implementation has moved faster than live verification and now needs a new integration/AI/backend phase rather than another frontend rewrite.

The project should preserve the existing TypeScript/Supabase application and add FastAPI as an optional intelligence and ranking service—not as a competing system of record.

## 1. Current architecture

### Frontend

- Monorepo managed by pnpm.
- `apps/mobile`: Expo 58.1.4, React Native 0.88.2, React 19.3.0, TypeScript 6.0.3.
- Expo Router provides file-based navigation and the auth/onboarding/tabs route gate.
- TanStack Query manages server state and infinite-property pagination.
- Zustand is used for small local stores.
- React Hook Form + Zod handle forms and validation.
- Reanimated, Gesture Handler, Haptics, Expo Image, Blur and native fonts provide the interaction and design foundation.
- Supabase JS is the existing authenticated data/API client.
- Demo content is separated into `src/demo/` and remains clearly labelled as illustrative.

### Backend and data

- Supabase Auth owns identity and sessions.
- Supabase PostgreSQL owns application data.
- Supabase Storage owns avatars, listing photos and private verification documents.
- Supabase Realtime supports roommate chat.
- Postgres migrations implement RLS, security-definer helpers, database guards, triggers, RPCs and indexes.
- Push registration is implemented in the app; push delivery uses a Supabase Edge Function pattern that still requires deployment and credentials.

### Navigation and feature organization

- Root layout provides session restoration, profile loading, onboarding checks and route decisions.
- Five bottom tabs provide Home, Discover, Roommates, Groups and Profile.
- Feature code is grouped under `src/features/`; reusable UI is under `src/components/` and integrations under `src/services/`.
- Route files live in `app/`, including nested auth/onboarding, property, roommate, group, chat, settings and admin flows.

## 2. Features that are implemented

| Area | Evidence | Status |
|---|---|---|
| Authentication and onboarding | Supabase auth store, deep-link flows, onboarding wizard, atomic-onboarding RPC with fallback | Implemented; live auth/database verification pending |
| Profiles | Profile and preference editing, avatar upload, completion state | Implemented |
| Property marketplace | Listing wizard, publishing, search/filter/sort, detail, cost breakdown, media, saved homes, comparison | Implemented; live storage/RLS verification pending |
| Enquiries and visits | Enquiry status pipeline, availability slots, overlap guard, visit state transitions | Implemented; live database verification pending |
| Roommate discovery | Lifestyle profiles, deterministic weighted compatibility, hard conflicts, discovery visibility | Implemented |
| Connections and chat | Request/accept/decline/cancel, Realtime chat, read receipts, unread counts | Implemented; end-to-end Realtime verification pending |
| Group housing | Group creation/invitations, pairwise group fit, collective budget, shortlist, voting, visit proposals | Implemented |
| Trust and safety | Blocks, person/listing reports, suspension, verification documents, admin queue | Implemented; live RLS/admin verification pending |
| Notifications | Database-written inbox, deep-link copy/routing, unread polling, push-token registration | Implemented; push delivery deployment pending |
| Production safeguards | Error boundary, analytics events, account export/deletion, profile privilege guard | Implemented; live RPC verification pending |

## 3. Partially implemented or not live-verified

- Supabase migrations are authored but have not been proven against the configured live database in this environment.
- Authentication, Storage, RLS and Realtime flows are code-complete but require real accounts and a real device/build.
- Push sending is not deployed even though token registration and inbox generation exist.
- Search ranking is deterministic and bounded; it is not a personalized server-side ML service.
- Group search currently starts from saved homes rather than a shared search experience.
- Location intelligence is not implemented beyond city/locality text fields and static quick-place chips.
- No FastAPI/Python backend or service repository exists.
- No maps or external geographic provider is integrated.
- Notifications are polling-based in the app; there is no deployed push sender.
- Desktop web uses the mobile tab-bar pattern and may not fully exploit widescreen layouts.

## 4. Most important UI/UX problems

1. **The app is visually coherent but still card/static in several areas.** Core polish exists, yet social-discovery feed behavior, gallery transitions and immersive property presentation are not complete enough to feel category-defining.
2. **Navigation needs responsive adaptation.** The floating bottom bar is strong on phones, but desktop should have side navigation or a top-level shell rather than a stretched mobile bar.
3. **The Home and Discover experiences do not yet feel personalized enough.** They surface real data and demo data, but they lack a unified explainable recommendation narrative.
4. **Loading, empty and error treatments are inconsistent across surfaces.** Reusable primitives exist, but some screens still use local implementations or conventional spinners.
5. **Property detail is functionally complete but can be more immersive.** Progressive disclosure, full-screen gallery navigation, owner context and recommendation context need stronger hierarchy.
6. **Create/Post has no dedicated first-class navigation entry.** Listing creation is reachable through dashboard/profile paths rather than the requested central action.
7. **Reduced motion, web gestures and desktop keyboard behavior need systematic validation.** Reanimated and native gestures exist, but web/desktop behavior must be checked explicitly.
8. **The public sample experience is prominent.** Demo data is clearly labelled, which is honest, but signed-out demo and real-backend states need a cleaner visual and behavioral distinction.

## 5. Backend improvements required

- Apply and validate migrations 1–5 against a real Supabase project, including RLS and trigger behavior.
- Make onboarding and account deletion operations observable and recoverable under network failures.
- Move bounded candidate discovery/ranking to server-side APIs when user and listing volumes justify it.
- Consolidate recommendation and compatibility contracts into typed, versioned schemas.
- Deploy and test the push sender with verified secrets and webhook authentication.
- Add PostgreSQL full-text search and focused indexes before introducing an external search engine.
- Add API/worker observability, structured audit trails and database-backed idempotency for mutations.
- Continue to use Supabase Auth for identity and RLS for authorization; no privileged key belongs in FastAPI or the Expo app.
- Add live integration tests for RLS, Storage, Realtime and RPC behavior; unit tests alone cannot verify these boundaries.

## 6. Proposed Python architecture

Add a separate `backend/` FastAPI service without moving the system of record.

```text
backend/
  app/
    main.py
    core/
      config.py
      auth.py
      logging.py
    api/
      dependencies.py
      roommates.py
      recommendations.py
      groups.py
      search.py
      health.py
    schemas/
    services/
      roommate_matching.py
      property_ranking.py
      group_compatibility.py
      budget_intelligence.py
      location_intelligence.py
    repositories/
      supabase_reader.py
    algorithms/
      scoring.py
    tests/
  requirements.txt
  .env.example
  README.md
```

Recommended responsibilities:

1. Validate the Supabase access token and derive `auth.uid()` from verified identity.
2. Read approved application data from Supabase/PostgreSQL using least-privilege credentials or short-lived server credentials.
3. Implement deterministic roommate scoring and matching explanations.
4. Rank property candidates using real budget, locality, furniture, amenities and interaction signals.
5. Aggregate pairwise compatibility and shared-budget calculations for groups.
6. Provide explainable search and recommendation endpoints.
7. Add health checks, pagination, CORS, rate limiting, structured logs and request IDs.
8. Use NumPy/SciPy only when numeric operations benefit; do not add machine learning until legitimate labeled interaction data exists.

Do not move all existing Supabase CRUD into FastAPI. Keep auth, RLS, Storage and existing mutations in Supabase; FastAPI should initially own read-heavy intelligence and ranking that can be independently scaled and tested.

Django is not justified at this stage. ZONEST needs an API, algorithm and analytics layer—not a second web/admin framework—unless an independent back-office workflow later requires Django.

## 7. Phased implementation plan

### Phase 1 — Audit

Complete at this document. Preserve all existing features and establish current test and build baselines.

### Phase 2 — Design system and core frontend

- Finalize responsive tokens and layout primitives.
- Rebuild Home and Discovery around visual social discovery.
- Upgrade PropertyCard and PropertyDetail galleries/interactions.
- Upgrade Roommate and Group screens with consistent premium hierarchy.
- Add desktop navigation and a dedicated listing action.
- Preserve existing routes and actions during migration.

### Phase 3 — FastAPI foundation

- Scaffold FastAPI, Pydantic schemas, auth integration, config, CORS and health routes.
- Add test environment and service/repository boundaries.
- Integrate Expo through `EXPO_PUBLIC_API_BASE_URL`.
- Verify Supabase/JWT identity handling before adding privileged operations.

### Phase 4 — Explainable intelligence

- Port and validate existing roommate matching with API contracts and explanations.
- Add property ranking and recommendation endpoints based only on actual profile/listing/interaction data.
- Add group compatibility and shared-budget endpoints.
- Add location-aware ranking only for available coordinates/localities; never invent coverage or facilities.

### Phase 5 — Advanced product experiences

- Implement saved searches, recent searches, stronger filtering and debounced suggestions.
- Add personalized rails and recommendation explanations.
- Improve shared in-group discovery and coordinator workflows.
- Complete deployed push delivery and notification orchestration.

### Phase 6 — Production hardening

- Run live RLS, Storage, RPC and Realtime verification.
- Run mobile/web performance checks and responsive accessibility checks.
- Add rate limiting, caching, pagination indexes and telemetry.
- Prepare separate frontend and backend deployment documentation.
- Execute store/go-live checklists.

## 8. Baseline verification

The fresh local baseline completed successfully:

- TypeScript: passed.
- Jest: 19 suites and 148 tests passed.
- ESLint: passed.
- Git working tree: clean before this audit document is committed.

These checks verify source behavior but not a live Supabase deployment or native device behavior.

## 9. Potential breaking changes and prevention

- **Route changes:** keep existing Expo Router paths and redirect aliases while adding responsive shells.
- **Auth changes:** do not replace the auth store or session storage; add FastAPI auth as a verification layer only.
- **Schema changes:** make database changes additive and reversible; apply migrations in order and add rollback notes.
- **Ranking changes:** preserve existing deterministic ranking and roommate engines; expose versioned explainable results and regression tests before migration.
- **Demo/production behavior:** keep `EXPO_PUBLIC_DEMO_MODE` explicit and never mix demo records into real mutation flows.
- **RLS changes:** test with anonymous, authenticated, blocked, suspended and admin identities before deployment.
- **Desktop layout:** use responsive composition without changing route or navigation state contracts.
- **FastAPI integration:** feature-detect the API and preserve Supabase fallbacks until intelligence endpoints are proven.

## 10. Next implementation target

Begin with the design system and the Home/Discovery/Property core rather than adding backend infrastructure first. The frontend currently has enough functional systems to support one precise visual transformation pass, while the Python backend is not present and should be introduced behind stable API contracts in the next controlled phase.
