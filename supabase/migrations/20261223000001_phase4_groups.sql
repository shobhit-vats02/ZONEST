-- ZONEST Phase 4: group housing.
-- Follows Phases 1-3. Apply in filename order via docs/SETUP_SUPABASE.md.
--
-- Model:
--  * housing_groups + group_members (membership rows; creator = admin).
--  * group_invitations: inviting requires an ACCEPTED roommate
--    connection between inviter and invitee (the Phase 3 bridge,
--    enforced in RLS). Accepting an invitation is the only path to a
--    group_members insert.
--  * group_shortlist + group_votes: collective property shortlisting.
--  * group_visit_proposals + responses: coordinate a viewing; the
--    actual booking still goes through property_visits (Phase 2).
--  * Group-mates may read each other's lifestyle/budget basics (via
--    SECURITY DEFINER helpers — no RLS recursion) so compatibility and
--    shared-budget maths can run for the whole group. Joining a group
--    therefore shares those ans      wers with its members; the UI says so.

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table if not exists public.housing_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 60),
  created_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists housing_groups_set_updated_at on public.housing_groups;
create trigger housing_groups_set_updated_at
  before update on public.housing_groups
  for each row execute function public.set_updated_at();

create table if not exists public.group_members (
  group_id uuid not null references public.housing_groups (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null default 'member' check (role in ('admin', 'member')),
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
create index if not exists group_members_user_idx
  on public.group_members (user_id, joined_at desc);

create table if not exists public.group_invitations (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.housing_groups (id) on delete cascade,
  inviter_id uuid not null references auth.users (id) on delete cascade,
  invitee_id uuid not null references auth.users (id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  check (inviter_id <> invitee_id)
);
create unique index if not exists group_invitations_pending_idx
  on public.group_invitations (group_id, invitee_id)
  where status = 'pending';
create index if not exists group_invitations_invitee_idx
  on public.group_invitations (invitee_id, status, created_at desc);
create index if not exists group_invitations_group_idx
  on public.group_invitations (group_id, status, created_at desc);

create table if not exists public.group_shortlist (
  group_id uuid not null references public.housing_groups (id) on delete cascade,
  property_id uuid not null references public.properties (id) on delete cascade,
  added_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (group_id, property_id)
);
create index if not exists group_shortlist_property_idx
  on public.group_shortlist (property_id);

create table if not exists public.group_votes (
  group_id uuid not null,
  property_id uuid not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  vote text not null check (vote in ('approve', 'pass')),
  updated_at timestamptz not null default now(),
  primary key (group_id, property_id, user_id),
  foreign key (group_id, property_id)
    references public.group_shortlist (group_id, property_id)
    on delete cascade
);

create table if not exists public.group_visit_proposals (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.housing_groups (id) on delete cascade,
  property_id uuid not null references public.properties (id) on delete cascade,
  proposed_by uuid not null references auth.users (id) on delete cascade,
  requested_date date not null,
  start_time time not null,
  end_time time not null,
  note text check (note is null or char_length(note) <= 500),
  status text not null default 'proposed' check (status in ('proposed', 'cancelled')),
  created_at timestamptz not null default now(),
  check (end_time > start_time)
);
create index if not exists group_visit_proposals_group_idx
  on public.group_visit_proposals (group_id, requested_date asc);

create table if not exists public.group_visit_responses (
  proposal_id uuid not null references public.group_visit_proposals (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  response text not null check (response in ('going', 'cant_go')),
  updated_at timestamptz not null default now(),
  primary key (proposal_id, user_id)
);

drop trigger if exists group_votes_set_updated_at on public.group_votes;
create trigger group_votes_set_updated_at
  before update on public.group_votes
  for each row execute function public.set_updated_at();
drop trigger if exists group_visit_responses_set_updated_at on public.group_visit_responses;
create trigger group_visit_responses_set_updated_at
  before update on public.group_visit_responses
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Membership helpers (SECURITY DEFINER: policies on group_members and
-- friends must never recurse into themselves).
-- ---------------------------------------------------------------------------
create or replace function public.is_group_member(p_group uuid, p_user uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.group_members
    where group_id = p_group and user_id = p_user
  );
$$;

create or replace function public.shares_group_with(p_a uuid, p_b uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1
    from public.group_members ga
    join public.group_members gb
      on ga.group_id = gb.group_id
    where ga.user_id = p_a and gb.user_id = p_b
  );
$$;

create or replace function public.is_group_admin(p_group uuid, p_user uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.group_members
    where group_id = p_group and user_id = p_user and role = 'admin'
  );
$$;

create or replace function public.has_accepted_connection(p_a uuid, p_b uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.roommate_connections c
    where c.status = 'accepted'
      and ((c.requester_id = p_a and c.addressee_id = p_b)
        or (c.requester_id = p_b and c.addressee_id = p_a))
  );
$$;

-- ---------------------------------------------------------------------------
-- Grants + Row Level Security
-- ---------------------------------------------------------------------------
revoke all on public.housing_groups from anon;
revoke all on public.group_members from anon;
revoke all on public.group_invitations from anon;
revoke all on public.group_shortlist from anon;
revoke all on public.group_votes from anon;
revoke all on public.group_visit_proposals from anon;
revoke all on public.group_visit_responses from anon;

grant select, insert, update, delete on public.housing_groups to authenticated;
grant select, insert, update, delete on public.group_members to authenticated;
grant select, insert, update, delete on public.group_invitations to authenticated;
grant select, insert, update, delete on public.group_shortlist to authenticated;
grant select, insert, update, delete on public.group_votes to authenticated;
grant select, insert, update, delete on public.group_visit_proposals to authenticated;
grant select, insert, update, delete on public.group_visit_responses to authenticated;

alter table public.housing_groups enable row level security;
alter table public.group_members enable row level security;
alter table public.group_invitations enable row level security;
alter table public.group_shortlist enable row level security;
alter table public.group_votes enable row level security;
alter table public.group_visit_proposals enable row level security;
alter table public.group_visit_responses enable row level security;

-- groups: members (and creator) read; creator creates/updates/deletes.
drop policy if exists "groups_select_members" on public.housing_groups;
create policy "groups_select_members"
  on public.housing_groups for select to authenticated
  using (created_by = auth.uid() or public.is_group_member(id, auth.uid()));

drop policy if exists "groups_insert_creator" on public.housing_groups;
create policy "groups_insert_creator"
  on public.housing_groups for insert to authenticated
  with check (created_by = auth.uid());

drop policy if exists "groups_update_creator" on public.housing_groups;
create policy "groups_update_creator"
  on public.housing_groups for update to authenticated
  using (created_by = auth.uid())
  with check (created_by = auth.uid());

drop policy if exists "groups_delete_creator" on public.housing_groups;
create policy "groups_delete_creator"
  on public.housing_groups for delete to authenticated
  using (created_by = auth.uid());

-- members: co-members read; insert ONLY via an accepted invitation for
-- yourself (creator bootstrap below is the single exception path taken
-- by the client right after group creation, still invitation-shaped:
-- the creator inserts their own admin row).
drop policy if exists "members_select_comembers" on public.group_members;
create policy "members_select_comembers"
  on public.group_members for select to authenticated
  using (user_id = auth.uid() or public.shares_group_with(auth.uid(), user_id));

drop policy if exists "members_insert_via_invitation" on public.group_members;
create policy "members_insert_via_invitation"
  on public.group_members for insert to authenticated
  with check (
    user_id = auth.uid()
    and (
      exists (
        select 1 from public.group_invitations i
        where i.group_id = group_id
          and i.invitee_id = auth.uid()
          and i.status = 'accepted'
      )
      or exists (
        select 1 from public.housing_groups g
        where g.id = group_id and g.created_by = auth.uid() and role = 'admin'
      )
    )
  );

drop policy if exists "members_update_admin_role" on public.group_members;
create policy "members_update_admin_role"
  on public.group_members for update to authenticated
  using (public.is_group_admin(group_id, auth.uid()))
  with check (public.is_group_admin(group_id, auth.uid()));

-- leave (self) or be removed (group admin).
drop policy if exists "members_delete_self_or_admin" on public.group_members;
create policy "members_delete_self_or_admin"
  on public.group_members for delete to authenticated
  using (user_id = auth.uid() or public.is_group_admin(group_id, auth.uid()));

-- invitations: invitee/inviter/members read; insert requires membership
-- AND an accepted roommate connection with the invitee; invitee responds;
-- inviter cancels while pending.
drop policy if exists "invitations_select_participants" on public.group_invitations;
create policy "invitations_select_participants"
  on public.group_invitations for select to authenticated
  using (
    invitee_id = auth.uid()
    or inviter_id = auth.uid()
    or public.is_group_member(group_id, auth.uid())
  );

drop policy if exists "invitations_insert_member_connected" on public.group_invitations;
create policy "invitations_insert_member_connected"
  on public.group_invitations for insert to authenticated
  with check (
    inviter_id = auth.uid()
    and status = 'pending'
    and public.is_group_member(group_id, auth.uid())
    and public.has_accepted_connection(auth.uid(), invitee_id)
  );

drop policy if exists "invitations_update_invitee_respond" on public.group_invitations;
create policy "invitations_update_invitee_respond"
  on public.group_invitations for update to authenticated
  using (invitee_id = auth.uid() and status = 'pending')
  with check (invitee_id = auth.uid() and status in ('accepted', 'declined'));

drop policy if exists "invitations_delete_inviter_cancel" on public.group_invitations;
create policy "invitations_delete_inviter_cancel"
  on public.group_invitations for delete to authenticated
  using (inviter_id = auth.uid() and status = 'pending');

-- group-mate readability of Phase 1/3 basics (compatibility + budget).
drop policy if exists "lifestyle_select_groupmates" on public.lifestyle_profiles;
create policy "lifestyle_select_groupmates"
  on public.lifestyle_profiles for select to authenticated
  using (public.shares_group_with(auth.uid(), user_id));

drop policy if exists "profiles_select_groupmates" on public.profiles;
create policy "profiles_select_groupmates"
  on public.profiles for select to authenticated
  using (public.shares_group_with(auth.uid(), id));

drop policy if exists "prefs_select_groupmates" on public.user_preferences;
create policy "prefs_select_groupmates"
  on public.user_preferences for select to authenticated
  using (public.shares_group_with(auth.uid(), user_id));

-- shortlist: members read; members add (as themselves); adder/admin remove.
drop policy if exists "shortlist_select_members" on public.group_shortlist;
create policy "shortlist_select_members"
  on public.group_shortlist for select to authenticated
  using (public.is_group_member(group_id, auth.uid()));

drop policy if exists "shortlist_insert_members" on public.group_shortlist;
create policy "shortlist_insert_members"
  on public.group_shortlist for insert to authenticated
  with check (added_by = auth.uid() and public.is_group_member(group_id, auth.uid()));

drop policy if exists "shortlist_delete_adder_or_admin" on public.group_shortlist;
create policy "shortlist_delete_adder_or_admin"
  on public.group_shortlist for delete to authenticated
  using (
    public.is_group_member(group_id, auth.uid())
    and (added_by = auth.uid() or public.is_group_admin(group_id, auth.uid()))
  );

-- votes: members read; members vote as themselves.
drop policy if exists "votes_select_members" on public.group_votes;
create policy "votes_select_members"
  on public.group_votes for select to authenticated
  using (public.is_group_member(group_id, auth.uid()));

drop policy if exists "votes_insert_members" on public.group_votes;
create policy "votes_insert_members"
  on public.group_votes for insert to authenticated
  with check (user_id = auth.uid() and public.is_group_member(group_id, auth.uid()));

drop policy if exists "votes_update_own" on public.group_votes;
create policy "votes_update_own"
  on public.group_votes for update to authenticated
  using (user_id = auth.uid() and public.is_group_member(group_id, auth.uid()))
  with check (user_id = auth.uid() and public.is_group_member(group_id, auth.uid()));

drop policy if exists "votes_delete_own" on public.group_votes;
create policy "votes_delete_own"
  on public.group_votes for delete to authenticated
  using (user_id = auth.uid() and public.is_group_member(group_id, auth.uid()));

-- visit proposals + responses: members coordinate.
drop policy if exists "proposals_select_members" on public.group_visit_proposals;
create policy "proposals_select_members"
  on public.group_visit_proposals for select to authenticated
  using (public.is_group_member(group_id, auth.uid()));

drop policy if exists "proposals_insert_members" on public.group_visit_proposals;
create policy "proposals_insert_members"
  on public.group_visit_proposals for insert to authenticated
  with check (proposed_by = auth.uid() and public.is_group_member(group_id, auth.uid()));

drop policy if exists "proposals_update_proposer_or_admin" on public.group_visit_proposals;
create policy "proposals_update_proposer_or_admin"
  on public.group_visit_proposals for update to authenticated
  using (public.is_group_member(group_id, auth.uid())
    and (proposed_by = auth.uid() or public.is_group_admin(group_id, auth.uid())))
  with check (public.is_group_member(group_id, auth.uid()));

drop policy if exists "responses_select_members" on public.group_visit_responses;
create policy "responses_select_members"
  on public.group_visit_responses for select to authenticated
  using (exists (
    select 1 from public.group_visit_proposals p
    where p.id = proposal_id and public.is_group_member(p.group_id, auth.uid())
  ));

drop policy if exists "responses_insert_members" on public.group_visit_responses;
create policy "responses_insert_members"
  on public.group_visit_responses for insert to authenticated
  with check (user_id = auth.uid() and exists (
    select 1 from public.group_visit_proposals p
    where p.id = proposal_id and p.status = 'proposed'
      and public.is_group_member(p.group_id, auth.uid())
  ));

drop policy if exists "responses_update_own" on public.group_visit_responses;
create policy "responses_update_own"
  on public.group_visit_responses for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());
