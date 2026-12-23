-- ZONEST Phase 5: trust & safety, moderation/admin, notifications,
-- identity verification, analytics, production hardening.
-- Follows Phases 1-4. Apply in filename order via docs/SETUP_SUPABASE.md.
--
-- Highlights:
--  * profiles gains is_admin / id_verified / suspended_at, with a
--    trigger that stops non-admins from ever writing those columns
--    (no self-promotion through the normal profile-update path).
--  * user_blocks + is_blocked_between() wired into the Phase 3/4
--    insert policies (connections, messages, group invitations).
--  * user_reports mirrors listing_reports; admins get read/update on
--    both report tables (moderation queue).
--  * notifications are written ONLY by SECURITY DEFINER triggers
--    (clients cannot forge them); clients render copy from
--    type+payload via a pure, tested mapping.
--  * ID verification via a PRIVATE storage bucket + submission rows;
--    approval flips profiles.id_verified by trigger.
--  * push_tokens for Expo push registration (sending is server-side;
--    see docs/PRODUCTION.md).
--  * analytics_events (first-party, insert-own only).
--  * Last-admin guard on group_members (delete/demote).
--  * complete_onboarding() RPC: profile + preferences in ONE
--    transaction (Phase 1's two sequential writes hardened).
--  * delete_my_account(): cascades the auth user (all public rows FK
--    cascade from auth.users); storage cleanup is best-effort client
--    side before the call.

-- ---------------------------------------------------------------------------
-- 1. Profile trust columns + helpers + escalation guard
-- ---------------------------------------------------------------------------
alter table public.profiles
  add column if not exists is_admin boolean not null default false,
  add column if not exists id_verified boolean not null default false,
  add column if not exists suspended_at timestamptz;

create or replace function public.is_admin(p_user uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select coalesce((select is_admin from public.profiles where id = p_user), false);
$$;

create or replace function public.is_suspended(p_user uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = p_user and suspended_at is not null
  );
$$;

-- Non-admins (and the normal app path) can never write trust columns.
-- auth.uid() is null under the SQL editor / service role / SECURITY
-- DEFINER writes (e.g. verification approval trigger), which stay
-- allowed. Admins may write anyone's trust columns.
create or replace function public.guard_profile_trust_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null and not public.is_admin(auth.uid()) then
    new.is_admin := old.is_admin;
    new.id_verified := old.id_verified;
    new.suspended_at := old.suspended_at;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_guard_trust_columns on public.profiles;
create trigger profiles_guard_trust_columns
  before update on public.profiles
  for each row execute function public.guard_profile_trust_columns();

-- Admins may read/update any profile (suspension, verification flips);
-- the guard trigger above still applies to non-admin callers.
drop policy if exists "profiles_select_admin" on public.profiles;
create policy "profiles_select_admin"
  on public.profiles for select to authenticated
  using (public.is_admin(auth.uid()));

drop policy if exists "profiles_update_admin" on public.profiles;
create policy "profiles_update_admin"
  on public.profiles for update to authenticated
  using (public.is_admin(auth.uid()))
  with check (public.is_admin(auth.uid()));

-- Suspended members disappear from discovery (own row stays readable).
drop policy if exists "lifestyle_select_own_or_discoverable" on public.lifestyle_profiles;
create policy "lifestyle_select_own_or_discoverable"
  on public.lifestyle_profiles for select to authenticated
  using (
    user_id = auth.uid()
    or (show_in_discovery = true and not public.is_suspended(user_id))
  );

drop policy if exists "profiles_select_discoverable" on public.profiles;
create policy "profiles_select_discoverable"
  on public.profiles for select to authenticated
  using (
    not public.is_suspended(id)
    and exists (
      select 1 from public.lifestyle_profiles lp
      where lp.user_id = profiles.id and lp.show_in_discovery = true
    )
  );

drop policy if exists "prefs_select_discoverable" on public.user_preferences;
create policy "prefs_select_discoverable"
  on public.user_preferences for select to authenticated
  using (
    not public.is_suspended(user_id)
    and exists (
      select 1 from public.lifestyle_profiles lp
      where lp.user_id = user_preferences.user_id and lp.show_in_discovery = true
    )
  );

-- ---------------------------------------------------------------------------
-- 2. Blocking
-- ---------------------------------------------------------------------------
create table if not exists public.user_blocks (
  blocker_id uuid not null references auth.users (id) on delete cascade,
  blocked_id uuid not null references auth.users (id) on delete cascade,
  reason text check (reason is null or char_length(reason) <= 500),
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index if not exists user_blocks_blocked_idx
  on public.user_blocks (blocked_id, created_at desc);

revoke all on public.user_blocks from anon;
grant select, insert, delete on public.user_blocks to authenticated;
alter table public.user_blocks enable row level security;

drop policy if exists "blocks_select_own" on public.user_blocks;
create policy "blocks_select_own"
  on public.user_blocks for select to authenticated
  using (blocker_id = auth.uid());

drop policy if exists "blocks_insert_own" on public.user_blocks;
create policy "blocks_insert_own"
  on public.user_blocks for insert to authenticated
  with check (blocker_id = auth.uid());

drop policy if exists "blocks_delete_own" on public.user_blocks;
create policy "blocks_delete_own"
  on public.user_blocks for delete to authenticated
  using (blocker_id = auth.uid());

create or replace function public.is_blocked_between(p_a uuid, p_b uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.user_blocks
    where (blocker_id = p_a and blocked_id = p_b)
       or (blocker_id = p_b and blocked_id = p_a)
  );
$$;

-- Recreate Phase 3/4 insert policies with the block gate added.
drop policy if exists "connections_insert_requester" on public.roommate_connections;
create policy "connections_insert_requester"
  on public.roommate_connections for insert to authenticated
  with check (
    requester_id = auth.uid()
    and status = 'pending'
    and not public.is_blocked_between(auth.uid(), addressee_id)
  );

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
        and not public.is_blocked_between(
          auth.uid(),
          case when c.requester_id = auth.uid() then c.addressee_id else c.requester_id end
        )
    )
  );

drop policy if exists "invitations_insert_member_connected" on public.group_invitations;
create policy "invitations_insert_member_connected"
  on public.group_invitations for insert to authenticated
  with check (
    inviter_id = auth.uid()
    and status = 'pending'
    and public.is_group_member(group_id, auth.uid())
    and public.has_accepted_connection(auth.uid(), invitee_id)
    and not public.is_blocked_between(auth.uid(), invitee_id)
  );

-- ---------------------------------------------------------------------------
-- 3. User reports + admin access to both report tables
-- ---------------------------------------------------------------------------
create table if not exists public.user_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users (id) on delete cascade,
  reported_user_id uuid not null references auth.users (id) on delete cascade,
  connection_id uuid references public.roommate_connections (id) on delete set null,
  category text not null check (category in (
    'harassment', 'spam', 'inappropriate_messages',
    'fake_profile', 'scam', 'other'
  )),
  details text check (details is null or char_length(details) <= 2000),
  status text not null default 'submitted' check (status in (
    'submitted', 'under_review', 'action_required', 'resolved', 'dismissed'
  )),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (reporter_id <> reported_user_id)
);
create index if not exists user_reports_reported_idx
  on public.user_reports (reported_user_id, status, created_at desc);
create index if not exists user_reports_reporter_idx
  on public.user_reports (reporter_id, created_at desc);

drop trigger if exists user_reports_set_updated_at on public.user_reports;
create trigger user_reports_set_updated_at
  before update on public.user_reports
  for each row execute function public.set_updated_at();

revoke all on public.user_reports from anon;
grant select, insert, update on public.user_reports to authenticated;
alter table public.user_reports enable row level security;

drop policy if exists "user_reports_select_own_or_admin" on public.user_reports;
create policy "user_reports_select_own_or_admin"
  on public.user_reports for select to authenticated
  using (reporter_id = auth.uid() or public.is_admin(auth.uid()));

drop policy if exists "user_reports_insert_own" on public.user_reports;
create policy "user_reports_insert_own"
  on public.user_reports for insert to authenticated
  with check (reporter_id = auth.uid());

drop policy if exists "user_reports_update_admin" on public.user_reports;
create policy "user_reports_update_admin"
  on public.user_reports for update to authenticated
  using (public.is_admin(auth.uid()))
  with check (public.is_admin(auth.uid()));

-- listing_reports: admins read + resolve; reporters keep own-read.
grant update on public.listing_reports to authenticated;

drop policy if exists "reports_select_admin" on public.listing_reports;
create policy "reports_select_admin"
  on public.listing_reports for select to authenticated
  using (public.is_admin(auth.uid()));

drop policy if exists "reports_update_admin" on public.listing_reports;
create policy "reports_update_admin"
  on public.listing_reports for update to authenticated
  using (public.is_admin(auth.uid()))
  with check (public.is_admin(auth.uid()));

-- Admins may archive/hide any property (moderation action). The owner
-- policies stay as-is; this is an additional permissive policy.
drop policy if exists "properties_update_admin" on public.properties;
create policy "properties_update_admin"
  on public.properties for update to authenticated
  using (public.is_admin(auth.uid()))
  with check (public.is_admin(auth.uid()));

-- ---------------------------------------------------------------------------
-- 4. Notifications (trigger-written only)
-- ---------------------------------------------------------------------------
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  type text not null check (char_length(type) between 2 and 60),
  payload jsonb not null default '{}'::jsonb,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_created_idx
  on public.notifications (user_id, created_at desc);
create index if not exists notifications_user_unread_idx
  on public.notifications (user_id, created_at desc) where is_read = false;

revoke all on public.notifications from anon;
-- No client INSERT: rows are created by SECURITY DEFINER triggers only.
grant select, update on public.notifications to authenticated;
alter table public.notifications enable row level security;

drop policy if exists "notifications_select_own" on public.notifications;
create policy "notifications_select_own"
  on public.notifications for select to authenticated
  using (user_id = auth.uid());

drop policy if exists "notifications_update_own_read" on public.notifications;
create policy "notifications_update_own_read"
  on public.notifications for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create or replace function public.enqueue_notification(
  p_user uuid,
  p_type text,
  p_payload jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_user is null then return; end if;
  insert into public.notifications (user_id, type, payload)
  values (p_user, p_type, coalesce(p_payload, '{}'::jsonb));
end;
$$;
revoke execute on function public.enqueue_notification(uuid, text, jsonb) from public;
revoke execute on function public.enqueue_notification(uuid, text, jsonb) from authenticated;

-- roommate connections
create or replace function public.notify_connection_request()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.enqueue_notification(
    new.addressee_id, 'connection_request',
    jsonb_build_object('actor_id', new.requester_id, 'connection_id', new.id));
  return new;
end; $$;

drop trigger if exists connections_notify_request on public.roommate_connections;
create trigger connections_notify_request
  after insert on public.roommate_connections
  for each row execute function public.notify_connection_request();

create or replace function public.notify_connection_accepted()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.status = 'pending' and new.status = 'accepted' then
    perform public.enqueue_notification(
      new.requester_id, 'connection_accepted',
      jsonb_build_object('actor_id', new.addressee_id, 'connection_id', new.id));
  end if;
  return new;
end; $$;

drop trigger if exists connections_notify_accepted on public.roommate_connections;
create trigger connections_notify_accepted
  after update of status on public.roommate_connections
  for each row execute function public.notify_connection_accepted();

-- messages
create or replace function public.notify_new_message()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_recipient uuid;
  v_actor_name text;
begin
  select case when c.requester_id = new.sender_id then c.addressee_id else c.requester_id end,
         (select full_name from public.profiles where id = new.sender_id)
    into v_recipient, v_actor_name
  from public.roommate_connections c
  where c.id = new.connection_id;
  if v_recipient is not null and v_recipient <> new.sender_id then
    perform public.enqueue_notification(
      v_recipient, 'new_message',
      jsonb_build_object(
        'actor_id', new.sender_id,
        'actor_name', coalesce(v_actor_name, 'A member'),
        'connection_id', new.connection_id));
  end if;
  return new;
end; $$;

drop trigger if exists messages_notify_recipient on public.roommate_messages;
create trigger messages_notify_recipient
  after insert on public.roommate_messages
  for each row execute function public.notify_new_message();

-- group invitations
create or replace function public.notify_group_invitation()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.enqueue_notification(
    new.invitee_id, 'group_invitation',
    jsonb_build_object(
      'actor_id', new.inviter_id,
      'group_id', new.group_id,
      'invitation_id', new.id));
  return new;
end; $$;

drop trigger if exists invitations_notify_invitee on public.group_invitations;
create trigger invitations_notify_invitee
  after insert on public.group_invitations
  for each row execute function public.notify_group_invitation();

create or replace function public.notify_group_invitation_response()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.status = 'pending' and new.status in ('accepted', 'declined') then
    perform public.enqueue_notification(
      new.inviter_id,
      case when new.status = 'accepted' then 'group_invitation_accepted' else 'group_invitation_declined' end,
      jsonb_build_object(
        'actor_id', new.invitee_id,
        'group_id', new.group_id,
        'invitation_id', new.id));
  end if;
  return new;
end; $$;

drop trigger if exists invitations_notify_response on public.group_invitations;
create trigger invitations_notify_response
  after update of status on public.group_invitations
  for each row execute function public.notify_group_invitation_response();

-- group visit proposal responses -> proposer
create or replace function public.notify_visit_response()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_proposer uuid;
  v_group uuid;
begin
  select proposed_by, group_id into v_proposer, v_group
  from public.group_visit_proposals where id = new.proposal_id;
  if v_proposer is not null and v_proposer <> new.user_id then
    perform public.enqueue_notification(
      v_proposer, 'visit_response',
      jsonb_build_object(
        'actor_id', new.user_id,
        'group_id', v_group,
        'proposal_id', new.proposal_id,
        'response', new.response));
  end if;
  return new;
end; $$;

drop trigger if exists visit_responses_notify on public.group_visit_responses;
create trigger visit_responses_notify
  after insert or update of response on public.group_visit_responses
  for each row execute function public.notify_visit_response();

-- property enquiries
create or replace function public.notify_new_enquiry()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.enqueue_notification(
    new.owner_id, 'new_enquiry',
    jsonb_build_object(
      'actor_id', new.tenant_id,
      'property_id', new.property_id,
      'enquiry_id', new.id));
  return new;
end; $$;

drop trigger if exists enquiries_notify_owner on public.property_enquiries;
create trigger enquiries_notify_owner
  after insert on public.property_enquiries
  for each row execute function public.notify_new_enquiry();

create or replace function public.notify_enquiry_update()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- Owner-driven states only (tenant closing their own enquiry would
  -- otherwise notify themselves).
  if old.status is distinct from new.status
     and new.status in ('viewed', 'responded', 'interested') then
    perform public.enqueue_notification(
      new.tenant_id, 'enquiry_update',
      jsonb_build_object(
        'property_id', new.property_id,
        'enquiry_id', new.id,
        'status', new.status));
  end if;
  return new;
end; $$;

drop trigger if exists enquiries_notify_tenant on public.property_enquiries;
create trigger enquiries_notify_tenant
  after update of status on public.property_enquiries
  for each row execute function public.notify_enquiry_update();

-- property visits
create or replace function public.notify_new_visit()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.enqueue_notification(
    new.owner_id, 'new_visit',
    jsonb_build_object(
      'actor_id', new.tenant_id,
      'property_id', new.property_id,
      'visit_id', new.id));
  return new;
end; $$;

drop trigger if exists visits_notify_owner on public.property_visits;
create trigger visits_notify_owner
  after insert on public.property_visits
  for each row execute function public.notify_new_visit();

create or replace function public.notify_visit_update()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.status is distinct from new.status
     and new.status in ('confirmed', 'rescheduled', 'declined', 'completed') then
    perform public.enqueue_notification(
      new.tenant_id, 'visit_update',
      jsonb_build_object(
        'property_id', new.property_id,
        'visit_id', new.id,
        'status', new.status));
  end if;
  return new;
end; $$;

drop trigger if exists visits_notify_tenant on public.property_visits;
create trigger visits_notify_tenant
  after update of status on public.property_visits
  for each row execute function public.notify_visit_update();

-- ---------------------------------------------------------------------------
-- 5. Push tokens (registration only; sending is server-side)
-- ---------------------------------------------------------------------------
create table if not exists public.push_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  token text not null,
  platform text not null check (platform in ('ios', 'android')),
  created_at timestamptz not null default now(),
  unique (token)
);
create index if not exists push_tokens_user_idx
  on public.push_tokens (user_id);

revoke all on public.push_tokens from anon;
grant select, insert, update, delete on public.push_tokens to authenticated;
alter table public.push_tokens enable row level security;

drop policy if exists "push_tokens_select_own" on public.push_tokens;
create policy "push_tokens_select_own"
  on public.push_tokens for select to authenticated
  using (user_id = auth.uid());

drop policy if exists "push_tokens_insert_own" on public.push_tokens;
create policy "push_tokens_insert_own"
  on public.push_tokens for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists "push_tokens_update_own" on public.push_tokens;
create policy "push_tokens_update_own"
  on public.push_tokens for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "push_tokens_delete_own" on public.push_tokens;
create policy "push_tokens_delete_own"
  on public.push_tokens for delete to authenticated
  using (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- 6. Identity verification (private bucket + submission queue)
-- ---------------------------------------------------------------------------
create table if not exists public.verification_submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  doc_kind text not null check (doc_kind in (
    'passport', 'drivers_license', 'aadhaar', 'other_id'
  )),
  storage_path text not null,
  status text not null default 'pending' check (status in (
    'pending', 'approved', 'rejected'
  )),
  review_note text check (review_note is null or char_length(review_note) <= 500),
  reviewed_by uuid references auth.users (id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index if not exists verification_submissions_one_pending_idx
  on public.verification_submissions (user_id) where status = 'pending';
create index if not exists verification_submissions_status_idx
  on public.verification_submissions (status, created_at desc);

revoke all on public.verification_submissions from anon;
grant select, insert, update on public.verification_submissions to authenticated;
alter table public.verification_submissions enable row level security;

drop policy if exists "verifications_select_own_or_admin" on public.verification_submissions;
create policy "verifications_select_own_or_admin"
  on public.verification_submissions for select to authenticated
  using (user_id = auth.uid() or public.is_admin(auth.uid()));

drop policy if exists "verifications_insert_own_pending" on public.verification_submissions;
create policy "verifications_insert_own_pending"
  on public.verification_submissions for insert to authenticated
  with check (user_id = auth.uid() and status = 'pending');

drop policy if exists "verifications_update_admin" on public.verification_submissions;
create policy "verifications_update_admin"
  on public.verification_submissions for update to authenticated
  using (public.is_admin(auth.uid()))
  with check (public.is_admin(auth.uid()));

-- Approval flips the profile badge (runs as definer; the trust-column
-- guard allows it because auth.uid()... see note: this trigger runs
-- inside the admin's update statement, where auth.uid() IS an admin,
-- so the guard permits the write).
create or replace function public.apply_verification_outcome()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'approved' and old.status is distinct from 'approved' then
    update public.profiles set id_verified = true where id = new.user_id;
  elsif new.status = 'rejected' and old.status = 'approved' then
    update public.profiles set id_verified = false where id = new.user_id;
  end if;
  return new;
end; $$;

drop trigger if exists verifications_apply_outcome on public.verification_submissions;
create trigger verifications_apply_outcome
  after update of status on public.verification_submissions
  for each row execute function public.apply_verification_outcome();

-- Private bucket: owners manage their own folder; admins read for review.
insert into storage.buckets (id, name, public)
values ('verification-docs', 'verification-docs', false)
on conflict (id) do nothing;

drop policy if exists "verification_docs_select_own_or_admin" on storage.objects;
create policy "verification_docs_select_own_or_admin"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'verification-docs'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.is_admin(auth.uid())
    )
  );

drop policy if exists "verification_docs_insert_own" on storage.objects;
create policy "verification_docs_insert_own"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'verification-docs'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "verification_docs_delete_own" on storage.objects;
create policy "verification_docs_delete_own"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'verification-docs'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- ---------------------------------------------------------------------------
-- 7. Analytics events (first-party, fire-and-forget)
-- ---------------------------------------------------------------------------
create table if not exists public.analytics_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete cascade,
  event_name text not null check (char_length(event_name) between 2 and 80),
  properties jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists analytics_events_created_idx
  on public.analytics_events (created_at desc);

revoke all on public.analytics_events from anon;
grant select, insert on public.analytics_events to authenticated;
alter table public.analytics_events enable row level security;

drop policy if exists "analytics_insert_own" on public.analytics_events;
create policy "analytics_insert_own"
  on public.analytics_events for insert to authenticated
  with check (user_id is null or user_id = auth.uid());

drop policy if exists "analytics_select_admin" on public.analytics_events;
create policy "analytics_select_admin"
  on public.analytics_events for select to authenticated
  using (public.is_admin(auth.uid()));

-- ---------------------------------------------------------------------------
-- 8. Group last-admin guard
-- ---------------------------------------------------------------------------
create or replace function public.guard_last_group_admin()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_other_admins int;
  v_other_members int;
begin
  if tg_op = 'DELETE' then
    if old.role <> 'admin' then return old; end if;
    select count(*) into v_other_admins from public.group_members
      where group_id = old.group_id and role = 'admin' and user_id <> old.user_id;
    select count(*) into v_other_members from public.group_members
      where group_id = old.group_id and user_id <> old.user_id;
    if v_other_members > 0 and v_other_admins = 0 then
      raise exception 'last_admin';
    end if;
    return old;
  end if;
  -- UPDATE: demoting the last admin while members remain is blocked.
  if old.role = 'admin' and new.role <> 'admin' then
    select count(*) into v_other_admins from public.group_members
      where group_id = old.group_id and role = 'admin' and user_id <> old.user_id;
    select count(*) into v_other_members from public.group_members
      where group_id = old.group_id and user_id <> old.user_id;
    if v_other_members > 0 and v_other_admins = 0 then
      raise exception 'last_admin';
    end if;
  end if;
  return new;
end; $$;

drop trigger if exists group_members_guard_last_admin_delete on public.group_members;
create trigger group_members_guard_last_admin_delete
  before delete on public.group_members
  for each row execute function public.guard_last_group_admin();

drop trigger if exists group_members_guard_last_admin_update on public.group_members;
create trigger group_members_guard_last_admin_update
  before update of role on public.group_members
  for each row execute function public.guard_last_group_admin();

-- ---------------------------------------------------------------------------
-- 9. Atomic onboarding completion RPC
-- ---------------------------------------------------------------------------
create or replace function public.complete_onboarding(
  p_profile jsonb,
  p_preferences jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'not_signed_in'; end if;

  insert into public.profiles (
    id, email, full_name, phone, city, avatar_url, intro, onboarding_completed_at
  )
  values (
    v_uid,
    coalesce(nullif(p_profile ->> 'email', ''), ''),
    nullif(p_profile ->> 'full_name', ''),
    nullif(p_profile ->> 'phone', ''),
    nullif(p_profile ->> 'city', ''),
    nullif(p_profile ->> 'avatar_url', ''),
    nullif(p_profile ->> 'intro', ''),
    now()
  )
  on conflict (id) do update set
    email = case when excluded.email <> '' then excluded.email else public.profiles.email end,
    full_name = coalesce(excluded.full_name, public.profiles.full_name),
    phone = coalesce(excluded.phone, public.profiles.phone),
    city = coalesce(excluded.city, public.profiles.city),
    avatar_url = coalesce(excluded.avatar_url, public.profiles.avatar_url),
    intro = coalesce(excluded.intro, public.profiles.intro),
    onboarding_completed_at = now();

  insert into public.user_preferences (
    user_id, intentions, preferred_city, preferred_locality,
    budget_min_monthly, budget_max_monthly, move_in_period, accommodation_type
  )
  values (
    v_uid,
    coalesce(
      (select array_agg(x) from jsonb_array_elements_text(
        coalesce(p_preferences -> 'intentions', '[]'::jsonb)) as x),
      '{}'
    ),
    nullif(p_preferences ->> 'preferred_city', ''),
    nullif(p_preferences ->> 'preferred_locality', ''),
    case when coalesce(p_preferences ->> 'budget_min_monthly', '') <> ''
      then (p_preferences ->> 'budget_min_monthly')::numeric end,
    case when coalesce(p_preferences ->> 'budget_max_monthly', '') <> ''
      then (p_preferences ->> 'budget_max_monthly')::numeric end,
    nullif(p_preferences ->> 'move_in_period', ''),
    nullif(p_preferences ->> 'accommodation_type', '')
  )
  on conflict (user_id) do update set
    intentions = excluded.intentions,
    preferred_city = coalesce(excluded.preferred_city, public.user_preferences.preferred_city),
    preferred_locality = coalesce(excluded.preferred_locality, public.user_preferences.preferred_locality),
    budget_min_monthly = coalesce(excluded.budget_min_monthly, public.user_preferences.budget_min_monthly),
    budget_max_monthly = coalesce(excluded.budget_max_monthly, public.user_preferences.budget_max_monthly),
    move_in_period = coalesce(excluded.move_in_period, public.user_preferences.move_in_period),
    accommodation_type = coalesce(excluded.accommodation_type, public.user_preferences.accommodation_type);
end;
$$;
revoke execute on function public.complete_onboarding(jsonb, jsonb) from public;
grant execute on function public.complete_onboarding(jsonb, jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- 10. Account deletion (cascades from auth.users)
-- ---------------------------------------------------------------------------
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'not_signed_in'; end if;
  -- Every public row owned by the user FK-cascades from auth.users
  -- (profiles, preferences, lifestyle, connections, messages, groups,
  -- enquiries, visits, reports, blocks, notifications, tokens,
  -- verification submissions, analytics). Storage objects are removed
  -- best-effort by the client before this call (see accountService).
  delete from auth.users where id = v_uid;
end;
$$;
revoke execute on function public.delete_my_account() from public;
grant execute on function public.delete_my_account() to authenticated;
