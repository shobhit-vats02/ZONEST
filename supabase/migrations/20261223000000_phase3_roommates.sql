-- ZONEST Phase 3: intelligent roommate discovery.
-- Follows Phase 1 (profiles) and Phase 2 (marketplace). Apply in
-- filename order via docs/SETUP_SUPABASE.md.
--
-- Privacy model:
--  * lifestyle_profiles answers are visible to other signed-in users
--    ONLY when the owner sets show_in_discovery = true.
--  * profiles / user_preferences gain matching "discoverable" read
--    policies so discovery can show name/avatar/city/budget of
--    opted-in users — never of hidden ones.
--  * connections are participant-only; messaging unlocks only after
--    mutual acceptance (status = 'accepted').

-- ---------------------------------------------------------------------------
-- lifestyle_profiles: one row per user, answers nullable (missing data
-- is scored honestly by the compatibility engine, never as perfect).
-- ---------------------------------------------------------------------------
create table if not exists public.lifestyle_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  sleep_schedule text check (sleep_schedule in ('early_bird', 'night_owl', 'flexible')),
  wake_bucket text check (wake_bucket in ('before_6', 'm6_8', 'm8_10', 'after_10')),
  cleanliness int check (cleanliness is null or cleanliness between 1 and 5),
  study_work_style text check (study_work_style in (
    'morning_focus', 'night_focus', 'office_hours', 'flexible', 'mostly_away')),
  food_habit text check (food_habit in ('veg', 'nonveg', 'vegan', 'eggetarian')),
  cooking_frequency text check (cooking_frequency in ('daily', 'often', 'rarely', 'never')),
  smoking text check (smoking in ('never', 'occasional_outdoor', 'regular_outdoor', 'regular_indoor')),
  drinking text check (drinking in ('never', 'socially', 'regularly')),
  guests_frequency text check (guests_frequency in ('rarely', 'sometimes', 'weekly', 'often')),
  social_style text check (social_style in ('homebody', 'balanced', 'social')),
  noise_tolerance int check (noise_tolerance is null or noise_tolerance between 1 and 5),
  sharing_comfort text check (sharing_comfort in ('private_only', 'shared_ok', 'either')),
  has_pets boolean,
  pet_allergy boolean,
  occupation text check (occupation in ('student', 'working_professional', 'both', 'other')),
  intro text check (intro is null or char_length(intro) <= 500),
  show_in_discovery boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists lifestyle_discovery_idx
  on public.lifestyle_profiles (show_in_discovery, updated_at desc);

drop trigger if exists lifestyle_set_updated_at on public.lifestyle_profiles;
create trigger lifestyle_set_updated_at
  before update on public.lifestyle_profiles
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- roommate_connections: one row per unordered pair (expression unique
-- index). Decline/cancel delete the row — there is no 'declined'
-- zombie state; either side may start fresh later. Messaging requires
-- status = 'accepted' (mutual).
-- ---------------------------------------------------------------------------
create table if not exists public.roommate_connections (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references auth.users (id) on delete cascade,
  addressee_id uuid not null references auth.users (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  check (requester_id <> addressee_id)
);

create unique index if not exists roommate_connections_pair_idx
  on public.roommate_connections (
    least(requester_id, addressee_id),
    greatest(requester_id, addressee_id)
  );
create index if not exists roommate_connections_addressee_idx
  on public.roommate_connections (addressee_id, status, created_at desc);
create index if not exists roommate_connections_requester_idx
  on public.roommate_connections (requester_id, status, created_at desc);

-- ---------------------------------------------------------------------------
-- roommate_messages: 1:1 chat inside an accepted connection.
-- ---------------------------------------------------------------------------
create table if not exists public.roommate_messages (
  id uuid primary key default gen_random_uuid(),
  connection_id uuid not null references public.roommate_connections (id) on delete cascade,
  sender_id uuid not null references auth.users (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists roommate_messages_connection_created_idx
  on public.roommate_messages (connection_id, created_at asc);

-- Realtime fan-out for chat inserts (Supabase Realtime publication).
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'roommate_messages'
     ) then
    alter publication supabase_realtime add table public.roommate_messages;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Grants + Row Level Security
-- ---------------------------------------------------------------------------
revoke all on public.lifestyle_profiles from anon;
revoke all on public.roommate_connections from anon;
revoke all on public.roommate_messages from anon;

grant select, insert, update on public.lifestyle_profiles to authenticated;
grant select, insert, update, delete on public.roommate_connections to authenticated;
grant select, insert, update on public.roommate_messages to authenticated;

alter table public.lifestyle_profiles enable row level security;
alter table public.roommate_connections enable row level security;
alter table public.roommate_messages enable row level security;

-- lifestyle: own row always; others' rows only when opted into discovery.
drop policy if exists "lifestyle_select_own_or_discoverable" on public.lifestyle_profiles;
create policy "lifestyle_select_own_or_discoverable"
  on public.lifestyle_profiles for select to authenticated
  using (user_id = auth.uid() or show_in_discovery = true);

drop policy if exists "lifestyle_insert_own" on public.lifestyle_profiles;
create policy "lifestyle_insert_own"
  on public.lifestyle_profiles for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists "lifestyle_update_own" on public.lifestyle_profiles;
create policy "lifestyle_update_own"
  on public.lifestyle_profiles for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- discovery visibility for Phase 1 tables: authenticated users may read
-- profiles/preferences of people who opted into roommate discovery.
drop policy if exists "profiles_select_discoverable" on public.profiles;
create policy "profiles_select_discoverable"
  on public.profiles for select to authenticated
  using (exists (
    select 1 from public.lifestyle_profiles lp
    where lp.user_id = profiles.id and lp.show_in_discovery = true
  ));

drop policy if exists "prefs_select_discoverable" on public.user_preferences;
create policy "prefs_select_discoverable"
  on public.user_preferences for select to authenticated
  using (exists (
    select 1 from public.lifestyle_profiles lp
    where lp.user_id = user_preferences.user_id and lp.show_in_discovery = true
  ));

-- connections: participants only.
drop policy if exists "connections_select_participants" on public.roommate_connections;
create policy "connections_select_participants"
  on public.roommate_connections for select to authenticated
  using (requester_id = auth.uid() or addressee_id = auth.uid());

drop policy if exists "connections_insert_requester" on public.roommate_connections;
create policy "connections_insert_requester"
  on public.roommate_connections for insert to authenticated
  with check (requester_id = auth.uid() and status = 'pending');

-- Only the addressee may respond (accept). Cancellation/decline = delete
-- while pending, by either participant.
drop policy if exists "connections_update_addressee_accept" on public.roommate_connections;
create policy "connections_update_addressee_accept"
  on public.roommate_connections for update to authenticated
  using (addressee_id = auth.uid() and status = 'pending')
  with check (addressee_id = auth.uid() and status = 'accepted');

drop policy if exists "connections_delete_pending_participants" on public.roommate_connections;
create policy "connections_delete_pending_participants"
  on public.roommate_connections for delete to authenticated
  using (
    status = 'pending'
    and (requester_id = auth.uid() or addressee_id = auth.uid())
  );

drop policy if exists "connections_delete_accepted_participants" on public.roommate_connections;
create policy "connections_delete_accepted_participants"
  on public.roommate_connections for delete to authenticated
  using (
    status = 'accepted'
    and (requester_id = auth.uid() or addressee_id = auth.uid())
  );

-- messages: participants of an ACCEPTED connection only (mutual-accept
-- gate enforced here, not just in the UI).
drop policy if exists "messages_select_participants" on public.roommate_messages;
create policy "messages_select_participants"
  on public.roommate_messages for select to authenticated
  using (exists (
    select 1 from public.roommate_connections c
    where c.id = connection_id
      and c.status = 'accepted'
      and (c.requester_id = auth.uid() or c.addressee_id = auth.uid())
  ));

drop policy if exists "messages_insert_participants" on public.roommate_messages;
create policy "messages_insert_participants"
  on public.roommate_messages for insert to authenticated
  with check (
    sender_id = auth.uid()
    and exists (
      select 1 from public.roommate_connections c
      where c.id = connection_id
        and c.status = 'accepted'
        and (c.requester_id = auth.uid() or c.addressee_id = auth.uid())
    )
  );

-- read receipts: a participant may mark the other's messages read.
drop policy if exists "messages_update_recipient_read" on public.roommate_messages;
create policy "messages_update_recipient_read"
  on public.roommate_messages for update to authenticated
  using (exists (
    select 1 from public.roommate_connections c
    where c.id = connection_id
      and c.status = 'accepted'
      and (c.requester_id = auth.uid() or c.addressee_id = auth.uid())
      and sender_id <> auth.uid()
  ))
  with check (exists (
    select 1 from public.roommate_connections c
    where c.id = connection_id
      and c.status = 'accepted'
      and (c.requester_id = auth.uid() or c.addressee_id = auth.uid())
      and sender_id <> auth.uid()
  ));
