# ZONEST — Phase 3 Completion Report

**Phase:** 3 of 5 — Intelligent roommate discovery (pillar B core)
**Branch:** `phase-3-roommates` (from Phase 2 @ `cc29d9a`)
**Gate rule honoured:** Phase 4 does **not** start until you explicitly approve this report.

---

## 1. What Phase 3 delivers

- **Lifestyle profiles** — a 15-question lifestyle quiz (sleep schedule & wake time, cleanliness 1–5, study/work rhythm, food & cooking, smoking, drinking, guests, social style, noise comfort, room-sharing, pets/allergy, occupation) plus a short intro and an explicit **discovery visibility toggle** (default hidden). Live completeness %; unanswered ≠ assumed.
- **Compatibility engine** (`src/features/roommates/compatibility.ts`) — a pure, deterministic, UI-free module built exactly to spec:
  - **Hard filters first** (override everything): different preferred cities, non-overlapping budget ranges, non-smoker vs regular indoor smoker, pet allergy vs has-pets.
  - **Weighted scoring** over the seven spec categories — Sleep 20 · Budget 20 · Cleanliness 15 · Study/work 15 · Food 10 · Social 10 · Guests 10 (sum = 100).
  - **Explainable**: every category returns a score *and* a plain-language reason (“Sleep · 80 — One of you is flexible…”), shown in the UI breakdown and surfaced as highlight chips on candidate cards.
  - **Missing data is honest**: unanswered categories score 35 (below midpoint, never 100) and a `completeness` value tells users how much of the comparison was real. Engine is symmetric (a↔b identical) and fully deterministic (id tie-break).
  - Built for reuse: Phase 4 group compatibility will aggregate pairwise results from this module.
- **Discovery feed** (Roommates tab) — only opted-in members ever appear; candidates are hard-filtered, ranked by the engine, and shown with score badge/bar, top match reasons, budget/city/occupation, and connection actions. Hidden-self state is explicit (“You’re hidden” + one-tap path to fix it).
- **Candidate profiles** — full trait list, engine breakdown with per-category bars/notes, hard-conflict explanation when a direct link lands on a filtered pair, and the member’s intro **unlocked only after mutual acceptance**.
- **Privacy-first connections** — send/accept/decline/cancel requests; decline & cancel delete the pair row (no zombie states); one row per unordered pair enforced by a Postgres expression unique index. **Messaging is impossible before mutual acceptance** — enforced by RLS (`status = 'accepted'`), not just UI.
- **Messaging** — 1:1 chat inside accepted connections with Supabase Realtime subscription (+15s polling safety net), read receipts, unread badges on the connections inbox and discovery entry point, and tappable icebreaker starters on an empty thread.

## 2. Database (`supabase/migrations/20261223000000_phase3_roommates.sql`)

- `lifestyle_profiles` (typed, check-constrained columns; `show_in_discovery` default false).
- `roommate_connections` (unique unordered-pair index via `least/greatest`), `roommate_messages` (+ added to the `supabase_realtime` publication).
- RLS: lifestyle rows readable by others **only** when opted in; new “discoverable” read policies on Phase 1 `profiles`/`user_preferences` (same opt-in gate) so discovery can show name/avatar/city/budget of visible members only; connections/messages participant-only with the accepted-only messaging gate; recipient-only read-receipt updates.

## 3. Code structure (new in Phase 3)

| Area | Files |
|---|---|
| Engine (tested) | `src/features/roommates/compatibility.ts` (22 tests), `roommateTypes.ts`, `roommateConstants.ts`, `connectionState.ts` |
| Services/hooks | `src/services/roommateService.ts`, `src/features/roommates/{useRoommateQueries,useConnectionActions}.ts` |
| Components | `src/components/roommate/{CandidateCard,ScoreBreakdown}.tsx` (+ card tests) |
| Screens/routes | `RoommatesHome` (tab), `CandidateProfile`, `LifestyleEditor`, `ConnectionsScreen`, `ChatScreen`; routes `/roommate/[id]`, `/lifestyle`, `/connections`, `/chat/[connectionId]`; Profile menu entries; Dashboard “Live now” labels |

## 4. Verification — what was actually tested here

| Gate | Result |
|---|---|
| `tsc --noEmit` (strict) | ✅ PASS |
| ESLint | ✅ 0 problems |
| Jest | ✅ 10 suites, **91/91 tests pass** (25 new: engine invariants, hard-conflict matrix in both directions, missing-data floor, budget overlap incl. boundary-touching ranges, pair-matrix canonical ordering both ways, determinism/tie-break, completeness; CandidateCard rendering + action wiring for none/received/connected states) |
| `expo-doctor` | ✅ 20/20 |
| `expo export` Android + iOS | ✅ both bundle (Hermes) |
| Secrets scan | ✅ clean; no `.env` committed |

Two engine bugs were caught by tests during the build and fixed properly (unquoted `a|b` object keys; lexicographic pair keys replaced by canonical ordering; inclusive budget-boundary overlap). They are covered by regression tests.

## 5. NOT verified — needs your Supabase project + two real accounts/devices

- Applying the Phase 3 migration (SQL reviewed + logic-tested in TS, not executed against Postgres here; Realtime publication change included).
- End-to-end: two opted-in users see each other → hard filters actually exclude a mismatched pair → request/accept → chat delivers via Realtime with read receipts and unread badges.
- Discovery visibility RLS (hidden users truly invisible; `profiles`/`user_preferences` discoverable policies behave under real auth).
- Chat behaviour on flaky networks/backgrounding (polling fallback exists; push notifications are Phase 5).

**Until Supabase is connected (see updated `docs/SETUP_SUPABASE.md`), roommate screens show honest not-connected / sign-in states — no fake people, ever.**

## 6. Known limitations (deliberate)

1. **Discovery pool is bounded** (latest 60 opted-in profiles, engine ranks client-side). Fine at launch scale; move scoring server-side (SQL function/Edge Function) when the pool grows.
2. **Declined/cancelled requests leave no audit row** (by design — keeps the pair state machine trivially consistent; Phase 5 moderation can add history).
3. **Intro text travels with the opted-in lifestyle row** (RLS lets discovery viewers fetch it); the UI reveals it only after mutual acceptance, and users opt in knowing their profile is shown to members. A stricter split (separate intro table) is possible later if desired.
4. **No blocking/reporting of people yet** — that’s Phase 5 trust & safety scope; declining/removing a connection is the Phase 3 boundary.
5. **Move-in period & sharing comfort** are displayed and stored but not scored (not in the spec’s seven categories); they inform conversation after connecting.

## 7. Manual verification checklist (two accounts, after Supabase setup)

1. Apply Phase 1 → 2 → 3 migrations; add `.env`; sign in as User A and User B; complete onboarding for both.
2. As A: Profile → Roommate profile → answer lifestyle questions (try leaving some blank), write intro, turn **on** discovery visibility, save. Repeat partially for B with deliberately clashing answers (night owl vs early bird, different cities or budgets).
3. As A (Roommates tab): B appears (or is correctly filtered out with the “everyone filtered” explainer if you set a hard mismatch — verify by widening budget city and seeing B appear).
4. Open B’s card → “Why this match?” — check per-category bars/notes and missing-data honesty; confirm intro is locked.
5. Send connection request (B sees badge/count on Roommates + Connections). As B: accept. Both: intros unlock; A messages B; B replies; confirm Realtime arrival without pull-to-refresh, read ticks, unread badge clears.
6. Test boundaries: decline a request (disappears for both); cancel a sent request; remove an accepted connection (chat becomes inaccessible); turn visibility off as B (A should no longer discover B; existing connection/chat behaviour per your judgement).
7. Airplane-mode send (readable error, draft preserved), large-font display, dark/light themes.

## 8. To run locally

```sh
pnpm install
cp apps/mobile/.env.example apps/mobile/.env   # EXPO_PUBLIC_SUPABASE_URL + ANON_KEY
pnpm start
pnpm check   # tsc + eslint + jest + doctor
```

---

**Phase 3 is complete pending your manual verification. Stopping here for your approval before any Phase 4 work.**
