# ZONEST — Phase 2 Completion Report

**Phase:** 2 of 5 — Broker-free rental marketplace (complete pillar A)
**Branch:** `phase-2-marketplace` (from Phase 1 `main` @ `547ede6`)
**Gate rule honoured:** Phase 3 does **not** start until you explicitly approve this report.

---

## 1. What Phase 2 delivers

The full owner→tenant rental loop, wired to real Supabase tables (no mock listings anywhere):

- **Discovery (Discover tab)** — server-side search & filtering via PostgREST (never downloads the whole catalogue): text search (title/locality/city/address/PIN, sanitised), city/locality with live suggestions, monthly-total budget range, category, listing type, furnishing, occupancy, bedrooms/bathrooms minimums, amenities (AND semantics), availability-now/by-date, student/pet-friendly. Six sorts including a documented deterministic “Recommended” ranking. Infinite scroll (20/page), featured + recently-added rails, recent searches (on-device), quick-place chips (your profile city, Vadodara, near Parul University).
- **Property detail** — paged photo gallery with counter, itemised cost card (rent + every declared recurring charge, known monthly total up front, deposit/one-time/intermediary amounts disclosed), configuration, amenities with icons, house rules, owner card (name/avatar snapshot only — no email/phone), similar homes, native share sheet, report flow.
- **Enquiries** — tenant sends (10–2000 chars, one open enquiry per home enforced by DB partial unique index), owner responds through a status pipeline (`new → viewed/responded/interested`, either side may close) enforced by a DB trigger, not just UI.
- **Visit scheduling** — date/time picker with native platform controls, owner-published visiting slots (one-tap), half-open overlap validation on client *and* a SECURITY DEFINER backend guard (conflicts across same property OR same owner), owner confirm/decline/complete/propose-new-time, tenant cancel-and-rebook (tenants cannot move times — backend-enforced, UI matches).
- **Saved + compare** — saved homes (DB-backed, cross-device) and a session compare tray (max 3) opening a side-by-side table that highlights differing rows and never declares a winner or invents a score.
- **Owner dashboard** — My Listings (publish/pause/delete, view-as-tenant), full 5-step listing wizard (basics → location → space → costs/terms → photos & review) with per-step validation, draft gate vs publish gate, photo pick/cover/reorder/categories, autosaved draft text on-device, photo upload-before-write save ordering, amenity linking, visiting-slot management, received-enquiry/visit inboxes with counts. Linked from Dashboard and Profile.
- **Trust basics** — listing reports (category + details, reporter-only visibility; moderation UI is Phase 5), intermediary-charge disclosure (any listing declaring a brokerage amount is labelled as such instead of a blanket “broker-free” claim).

## 2. Database (`supabase/migrations/20261222000000_phase2_marketplace.sql`, 720 lines)

- `amenities` catalogue (20 seeded rows), `properties` with separate recurring charge columns and a **generated `monthly_known_total`** (rent + maintenance + electricity + water + internet + other) mirrored in TypeScript (`costBreakdown.ts`) — the UI can never show a rent-only headline when known costs exist.
- `property_images` (unique storage path, one-cover partial unique index), `property_amenities`, `saved_properties`.
- `property_enquiries`, `owner_availability_slots`, `property_visits`, `listing_reports`, `property_status_history` (trigger-logged).
- Guards: enquiry/visit transition triggers (immutability, role rules, terminal lock, owner time-change only via reschedule), `prevent_visit_conflict` overlap guard, status-history trigger, `set_updated_at` triggers.
- RLS on every table (published-or-own reads; participants-only enquiries/visits; own saved/reports/slots), anon read-only on published catalogue, public `property-images` bucket with `<uid>/…` folder write policies.
- Indexes: status+total, status+published, owner, city, `pg_trgm` on title/locality/city.

## 3. Code structure (new in Phase 2)

| Area | Files |
|---|---|
| Pure logic (tested) | `src/features/properties/{propertyTypes,propertyConstants,costBreakdown,propertyFilters,ranking,comparison,visitUtils,compareStore,listingPayload}.ts`, `src/lib/propertyValidation.ts` |
| Services | `src/services/{propertyService,engagementService,listingService,searchHistory}.ts` |
| Hooks | `src/features/properties/usePropertyQueries.ts` |
| Components | `src/components/property/{PropertyCard,AmenityIcon,CostBreakdownCard,EngagementSheets,PropertyFiltersSheet}.tsx`, `src/components/ui/DateTimeField.tsx` |
| Screens | `DiscoverHome`, `PropertyDetail`, `SavedProperties`, `CompareScreen`, `MyListings`, `ListingWizard`, `AvailabilityScreen`, `EnquiriesScreen`, `VisitsScreen` (+ 9 route files) |
| Dependency | `@react-native-community/datetimepicker` via `expo install` (config plugin registered) |

## 4. Verification — what was actually tested here

| Gate | Result |
|---|---|
| `tsc --noEmit` (strict + `noUncheckedIndexedAccess`) | ✅ PASS |
| ESLint (expo config, 9.39.5) | ✅ 0 problems |
| Jest (`jest-expo`, serial) | ✅ 8 suites, **66/66 tests pass** (25 new Phase 2 logic/component tests: cost maths, filters, ranking determinism, comparison, visit windows, validation gates, payload builder, compare store, PropertyCard rendering incl. intermediary-charge disclosure) |
| `expo-doctor` | ✅ 20/20 |
| `expo export --platform android` | ✅ bundles (Hermes `.hbc` 8.8MB) |
| `expo export --platform ios` | ✅ bundles (Hermes `.hbc` 8.8MB) |
| Secrets scan | ✅ no keys/`service_role` in source; no `.env` committed |

Environment notes (honest): the first Android export attempt was OOM-killed inside `hermesc` (1.9GB sandbox) and succeeded on retry with one Metro worker; exports are pure bundling checks, not device runs. A `testTimeout: 30000` was added to Jest config because component renders exceed Jest’s 5s default on slow machines.

## 5. NOT verified — needs your Supabase project + a real phone

Nothing below was faked or simulated; it simply cannot be exercised headlessly:

- Applying either migration to a real Supabase project (SQL reviewed by eye + logic-tested in TS, but not executed against Postgres here).
- Authenticated flows end-to-end (owner publishes with photos → tenant discovers/enquires/books → owner responds) against live RLS/storage.
- Photo upload to the `property-images` bucket (public URLs, owner-folder policies) on a device.
- Native date/time pickers, gallery paging, filter sheet, compare table scrolling on Android/iOS hardware; reduced-motion and font scaling behaviour.
- Deep-link return paths into specific listings (detail route is linkable: `zonest://property/<id>`).

**Until you create the free Supabase project and add `.env` (see `docs/SETUP_SUPABASE.md`, updated for Phase 2), the marketplace screens show an honest “Backend not connected yet” state — by design, no fake listings.**

## 6. Known limitations (deliberate, with reasons)

1. **Ranking is a transparency heuristic, not relevance ML.** “Recommended” combines completeness (cover, ≥3 photos, description length, locality, beds/baths), recency and budget/query fit with a stable id tie-break. It is deterministic and documented in `ranking.ts`; scores are never shown to users.
2. **Tenant reschedule = cancel + rebook.** The DB guard (by design) only lets owners move a visit, so tenants cancel and book a fresh time from the listing. Owners propose new times in-app.
3. **Wizard draft autosave persists text/amenities/step; photos must be re-picked** if the app is closed before first save (local photo-library URIs don’t reliably survive). The wizard says so explicitly.
4. **No maps** — coordinates are stored/displayed as entered; map rendering is a later polish item (needs API keys/consent copy).
5. **Reports have no admin UI yet** (Phase 5) — rows are recorded with reporter-only RLS visibility.
6. **Signed-out browsing** works for catalogue/detail, but viewing slots requires the anon slot-read policy (included); enquiring/booking/saving prompt for sign-in.

## 7. Manual verification checklist (your device, after Supabase setup)

1. Create Supabase project → apply Phase 1 then Phase 2 migrations → add `.env` (URL + anon key) → run the app.
2. Register two accounts (owner + tenant) via the Phase 1 auth flow; complete onboarding for both.
3. As owner (Profile → My listings → List a home): walk all 5 wizard steps; save a draft; close/reopen (text restored); add photos (cover star, reorder, category); publish.
4. As tenant: Discover shows the listing in Featured/All homes; search its locality; filter by budget including charges; open detail (gallery, cost card totals, rules).
5. Tenant: heart to save (check Saved + badge), Compare two homes (tray → table), Enquire (send; verify owner sees it under Received), Schedule visit (try an overlapping time with a second booking — should be refused politely; try an owner slot).
6. As owner: confirm the visit, propose a new time once; mark enquiry Responded/Interested; pause the listing (tenant should no longer find it in search).
7. Tenant: cancel & rebook a visit; report the listing from its detail page.
8. Test unhappy paths: publish without photo (blocked with checklist), sign-out states, airplane mode errors, large-font display.

## 8. To run locally

```sh
# Prerequisites: Node ≥ 22.13, pnpm
pnpm install
cp apps/mobile/.env.example apps/mobile/.env   # then fill EXPO_PUBLIC_SUPABASE_URL / _ANON_KEY
pnpm start        # Metro; scan the QR with Expo Go, or press a / i for emulators
pnpm check        # tsc + eslint + jest + doctor (from repo root scripts)
```

---

**Phase 2 is complete pending your manual verification. Stopping here for your approval before any Phase 3 work.**
