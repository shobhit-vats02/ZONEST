# Supabase setup for ZONEST (Phases 1–3)

Everything in the app already knows how to talk to Supabase — it is
waiting for **your** project. Until you finish this guide the app shows
an explicit "Backend not configured yet" state and disables auth
submit. Nothing is mocked.

You need only two values in the app: the project URL and the **anon**
(public) key. **Never** copy the `service_role` key into this repo,
the app, or a chat message — it bypasses Row Level Security by design.

## 1. Create the project (free tier is enough for development)

1. Go to [supabase.com](https://supabase.com) → **New project**.
2. Name it e.g. `zonest-dev`. Pick the closest region offered
   (South Asia / Mumbai if available), set a strong database password
   (save it in your password manager — the app never needs it).

## 2. Apply the Phase 1 + 2 + 3 + 4 + 5 schemas

Option A — Dashboard SQL editor (no CLI needed):

1. Open your project → **SQL Editor** → **New query**.
2. Paste the full contents of
   `supabase/migrations/20261221000000_phase1_profiles.sql`.
3. Run it. You should see `Success. No rows returned`.
4. Repeat with `supabase/migrations/20261222000000_phase2_marketplace.sql`
   (amenities catalogue, properties + images/amenities/saved joins,
   enquiries, availability slots, visits, reports, status history,
   transition/conflict guards, and the public `property-images`
   storage bucket with owner-folder write policies).
5. Repeat with `supabase/migrations/20261223000000_phase3_roommates.sql`
   (lifestyle profiles, discovery-visibility policies on profiles/
   preferences, roommate connections + messages with Realtime).
6. Repeat with `supabase/migrations/20261223000001_phase4_groups.sql`
   (housing groups + members, connection-gated invitations, shared
   shortlist + votes, group visit proposals, group-mate readability
   policies). Run this AFTER the Phase 3 file — its invitation policy
   reads `roommate_connections`.
7. Repeat with `supabase/migrations/20261224000000_phase5_trust.sql`
   (profile trust columns + escalation guard, user blocks, user
   reports, trigger-written notifications, push tokens, private
   ID-verification bucket + queue, analytics events, group
   last-admin guard, onboarding/account RPCs). Run this LAST —
   its policies and triggers reference the earlier tables.

Option B — Supabase CLI (on your own machine):

```sh
npm i -g supabase        # or brew install supabase/tap/supabase
supabase link --project-ref <your-project-ref>
supabase db push         # applies supabase/migrations/* in order
```

Together these create `profiles`, `user_preferences`, the `avatars`
bucket (Phase 1), the full marketplace schema + `property-images`
bucket (Phase 2), the roommate-discovery schema (Phase 3), the
group-housing schema (Phase 4), and the trust/moderation/
notifications schema (Phase 5), plus all Row Level Security policies
and the backend transition guards. Verify in **Database → Policies** that the
tables show RLS enabled with the policies from the migrations.

**First admin (Phase 5):** after your own account exists (sign up
once in the app), promote yourself in the SQL editor:

```sql
update public.profiles set is_admin = true
where email = 'you@example.com';
```

The admin console lives at `/admin` in the app (Settings → Admin
console, visible only to admins). See `docs/PRODUCTION.md` for the
full go-live checklist.

## 3. Configure the client

1. Project → **Settings → API**: copy **Project URL** and the **anon
   public** key.
2. In this repo: `cp apps/mobile/.env.example apps/mobile/.env` and
   fill both values. Restart Metro after editing `.env`
   (`EXPO_PUBLIC_*` vars are inlined at bundle time).
3. `.env` is git-ignored. Double-check with `git status` that it is
   not listed as an untracked file before committing anything.

## 4. Auth settings (Authentication → Providers → Email)

- **Enable Email provider.**
- **Confirm email: ON (recommended).** New users get a confirmation
  link and land in the app's "Check your inbox" state — the app never
  pretends they are signed in before confirming. (Turning it OFF makes
  registration sign in immediately; supported either way.)
- **Redirect URLs allow-list** (Authentication → URL Configuration →
  Redirect URLs). Add exactly:

  ```
  zonest://callback
  zonest://reset-password
  ```

  For **Expo Go** testing, the scheme is `exp://` with your dev
  machine's address, e.g. (replace with the IP Metro prints):

  ```
  exp://192.168.1.50:8081/--/callback
  exp://192.168.1.50:8081/--/reset-password
  ```

  EAS dev-build / production builds use the `zonest://` entries above.
  If a confirmation/reset email link lands on the wrong screen, this
  allow-list is the first place to check.

## 5. Smoke-test checklist (device)

1. Launch the app → welcome screen → **Get started**.
2. Register with a real inbox you can open. With confirmation ON:
   expect "Check your inbox", open the email, tap the link — the app
   should open signed-in into **onboarding**.
3. Walk onboarding steps 1–4, complete step 5 → dashboard greets you
   by first name. Kill the app mid-onboarding once and confirm the
   draft resumes.
4. Sign out (Profile → Sign out, confirm dialog) → back at welcome.
5. Sign in with a wrong password (friendly error), then correctly.
   Force-stop and relaunch: session should restore without sign-in.
6. **Forgot password** → open the email link on the phone → set a new
   password → lands in the app signed in.
7. Edit profile → change the photo → Save. In the dashboard
   (**Storage → avatars**) the upload should appear under a folder
   named with your user id.

## 6. Verify RLS actually holds (optional but recommended)

In the SQL editor, as the `postgres` role you bypass RLS, so instead
use **Authentication → Users** to create a second user, then from the
app sign in as user B and confirm user A's profile/preferences are
nowhere visible (they will not be — policies are own-row only). The
policy list to expect is in `docs/PHASE1_REPORT.md` § Database.

## Notes

- Free-tier projects pause after inactivity — resume from the
  dashboard if sign-in suddenly fails with a project-paused error.
- Later phases add their own migration files (`2026..._phase2_*.sql`
  etc.); apply them in filename order. Never edit an already-applied
  migration — add a new one.
