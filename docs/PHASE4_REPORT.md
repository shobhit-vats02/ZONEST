# ZONEST — Phase 4 Completion Report

**Phase:** 4 of 5 — Group housing + collective discovery (pillar C core)
**Branch:** `phase-4-groups` (from Phase 3 @ `5f3f131`)
**Gate rule honoured:** Phase 5 does **not** start until you explicitly approve this report.

---

## 1. What Phase 4 delivers

- **Housing groups** — create a named group (you become its admin), see your groups on the Groups tab with member counts, your role, and any invitations waiting for you. Leave a group any time; admins can remove members.
- **Trust-gated invitations** — you can only invite people you already share an **accepted roommate connection** with (Phase 3). This is enforced in the database (RLS), not just the UI: the invite picker lists exactly your accepted connections, and the invitation insert policy re-checks the accepted connection server-side. Accepting an invitation is the only path into `group_members` (plus a creator-bootstrap path for the group creator joining as admin).
- **Group compatibility** (`src/features/groups/groupCompatibility.ts`) — pure and deterministic, builds directly on the Phase 3 pairwise engine:
  - Headline **group score** = mean pairwise score across all member pairs, minus **10 points per hard-conflict pair** (city mismatch, non-overlapping budgets, smoking clash, pet-allergy clash) — so one bad pairing visibly drags the number, and the conflict list names the exact pair and reason ("Asha × Rahul: pets — one member has pets, the other is allergic") for the group to talk through.
  - Per-member average fit rows, weakest/strongest pair identification, graceful behaviour for 0/1-member groups.
- **Shared budget (equal split)** — the group's per-person ceiling is the **lowest stated member maximum**, and the group total is that × N. Members without a stated maximum are flagged ("based on members who set a maximum") instead of silently distorting the number; with nobody stating one, the UI says so rather than inventing ₹0. Every shortlisted home is checked against the shared total: "Fits the shared budget (~₹7,333 each)" or "₹6,000/mo over the shared budget".
- **Shared shortlist + voting** — add your **saved homes** (Phase 2) to the group shortlist; each home shows its standard property card plus the group's **approve/pass tally**, your own vote, and a budget-fit line. Votes are one per member per home, changeable any time. Homes that disappear show an honest fallback row with a remove action.
- **Coordinated visit proposals** — propose a date/time window (and optional note) for any shortlisted home; members respond **going / can't go** with live counts and names. Proposers and admins can cancel. Deliberately a *coordination* layer: the actual viewing booking still goes through the Phase 2 `property_visits` flow from the property page (owner slots, overlap guards), so the group's plans and the owner's calendar never diverge.
- **Disclosed privacy trade-off** — group-mates can read each other's lifestyle answers and budget basics (new RLS policies) so compatibility and shared-budget maths run for the whole group. Both the invitation card and the group screen state this plainly before anyone joins.

## 2. Database (`supabase/migrations/20261223000001_phase4_groups.sql`)

- Tables: `housing_groups`, `group_members` (PK group+user, role admin/member), `group_invitations` (partial unique index: one pending invitation per invitee per group), `group_shortlist`, `group_votes` (FK to shortlist rows, one vote per member per home), `group_visit_proposals` + `group_visit_responses`.
- Recursion-safe membership helpers as `SECURITY DEFINER` functions (`is_group_member`, `shares_group_with`, `is_group_admin`, `has_accepted_connection`) — policies never self-reference, the classic RLS recursion trap.
- Key policies: group reads for members/creator; member insert only via an **accepted** invitation (or creator-as-admin bootstrap); invitation insert requires membership **and** an accepted roommate connection with the invitee; invitee-only responses; shortlist/vote/proposal writes are member-only and identity-bound (`user_id = auth.uid()`); group-mate readability added for `lifestyle_profiles`, `profiles`, `user_preferences`.
- No anon access anywhere; everything is `authenticated` + RLS.

## 3. Code structure (new in Phase 4)

| Area | Files |
|---|---|
| Engine (tested) | `src/features/groups/groupCompatibility.ts` (13 tests), `groupTypes.ts` |
| Services/hooks | `src/services/groupService.ts`, `src/features/groups/{useGroupQueries,useGroupActions}.ts` |
| Components | `src/components/group/{GroupCard,GroupCompatibilityCard,ShortlistVoteCard,VisitProposalCard}.tsx` (+ 8 tests) |
| Screens/routes | `GroupsHome` (replaces the Phase 4 ComingSoon tab placeholder), `GroupDetail`; route `/group/[id]`; Groups tab is now live |

## 4. Verification — what was actually tested here

| Gate | Result |
|---|---|
| `tsc --noEmit` (strict) | ✅ PASS |
| ESLint | ✅ 0 problems |
| Jest | ✅ 13 suites, **112/112 tests pass** (21 new: group aggregation incl. conflict penalty + zero floor + determinism, shared-budget min×N / partial-data honesty / empty group, property budget-fit boundaries incl. unknown-budget-never-fits; GroupCard rendering/badges/press; VisitProposalCard tally, respond + cancel wiring, cancelled state) |
| `expo-doctor` | ✅ 20/20 |
| `expo export` Android + iOS | ✅ both bundle (Hermes) |
| Secrets scan | ✅ clean; no `.env` committed |

Process notes (honest): three mid-build bugs were caught by tsc/tests and fixed properly — a placeholder export that slipped into the hooks file, invitation name fields initially wired to the wrong side in one fetch, and an RNTL v14/React 19 quirk where a bare `fireEvent.press` leaks an async act scope that breaks the *next* test's render (fixed by flushing presses inside `await act(...)`; regression-safe pattern documented in the test file). A set of parallel same-file edits also raced once during the build; the affected files were re-patched sequentially and re-verified end-to-end by the gates above.

## 5. NOT verified — needs your Supabase project + real accounts/devices

- Applying the Phase 4 migration to Postgres (reviewed + TS-logic-tested here; the `SECURITY DEFINER` helpers and policy web in particular deserve the live check in §7).
- Multi-account end-to-end: create → invite (connected only) → accept → member rows land → shortlist/vote/proposals behave under real RLS with two/three signed-in users.
- The creator-bootstrap member insert and invitee-accept member insert against real policies; pending-invitation uniqueness under a double-tap race.
- Behaviour on flaky networks (mutations surface readable errors; query invalidation refreshes state).

**Until Supabase is connected (see updated `docs/SETUP_SUPABASE.md` — now Phases 1–4), group screens show honest not-connected / sign-in states — no fake groups or people, ever.**

## 6. Known limitations (deliberate)

1. **Equal splits only** — the shared budget assumes everyone pays the same share. Unequal splits (e.g. bigger room pays more) are a Phase 5+ refinement; the engine's `SharedBudget` shape leaves room for it.
2. **The −10-per-conflict-pair penalty is a product heuristic**, displayed transparently with the conflict list so members see *why* the score looks the way it does. Tune the constant in `groupCompatibility.ts` if product judgement says otherwise.
3. **No admin promotion or last-admin guard yet** — an admin can remove another admin, and the creator can leave, potentially leaving a group admin-less (members can still use everything except remove-member). Needs a small product decision (promote/demote UI + "can't leave as last admin") — proposed for Phase 5 polish.
4. **Visit proposals coordinate, they don't book** — by design (see §1). Reminders/calendar export ride on Phase 5 notifications.
5. **Shortlist sourcing is saved-homes only** — no in-group property search yet; discovering together (shared filters/search) is a natural Phase 5 addition.
6. **No group-size cap** — the maths is O(n²) pairwise and trivially fine for household-scale groups; a DB-level cap can be added if product wants one.
7. **Group-mates see each other's lifestyle/budget basics** — required for the compatibility maths, disclosed in the UI, and scoped by RLS to co-members only.

## 7. Manual verification checklist (three accounts, after Supabase setup)

1. Apply migrations in order (Phase 1 → 2 → 3 → **4**); add `.env`; sign in as A, B, C; complete onboarding + lifestyle profiles for all three and set budget maximums in preferences (A: ₹8,000, B: ₹12,000, C: leave unset).
2. A↔B and A↔C: connect and accept in Rooms. Leave B↔C unconnected for step 5.
3. As A (Groups tab): create "Vadodara trio". Invite B and C — both appear (accepted connections). C accepts → C sees the disclosure copy first, then lands in the group.
4. Open the group as A: group fit shows the member pairs; shared budget reads **₹24,000/mo total · ₹8,000 each** (lowest stated maximum — A's ₹8,000 — × 3 members) with the partial-data note, since C hasn't set one. Now set C's maximum to ₹10,000: the figures stay ₹24,000 / ₹8,000 but the partial-data note disappears. Finally raise A's maximum (or find another limiting member below ₹8,000, if you set one lower) and confirm the total moves to the new lowest maximum × 3.
5. Negative test: as B, try to invite C (no B↔C connection) — C must not appear in B's invite list (DB policy is the real gate). Also confirm a non-member D cannot open the group URL (RLS "not found" state).
6. As A: save a home in Discover (or reuse one), add it to the shortlist from the group screen; B votes Approve, C votes Pass — tallies and "you voted" states update for everyone; check the budget-fit line against ₹24,000. Change A's vote and confirm the tally moves.
7. Propose a visit for the shortlisted home (date/time/note); B responds going, C can't-go; counts/names update. Cancel the proposal as proposer; confirm responses lock. Then book the real visit from the property page (Phase 2 flow) to confirm the two layers coexist.
8. Admin actions: as A remove C (C loses access; group screens show not-found for C). Re-invite and re-accept C. As C: Leave group (confirm dialog) — verify C is out and A/B remain.
9. Boundaries: double-tap Invite (one pending invitation only); decline an invitation (no member row); airplane-mode votes/proposals (readable errors, no silent loss); large font; dark/light themes.

## 8. To run locally

```sh
pnpm install
cp apps/mobile/.env.example apps/mobile/.env   # EXPO_PUBLIC_SUPABASE_URL + ANON_KEY
pnpm start
pnpm check   # tsc + eslint + jest + doctor
```

---

**Phase 4 is complete pending your manual verification. Stopping here for your approval before any Phase 5 work.**
