-- ZONEST Phase 2: broker-free rental marketplace.
--followed by Phase 1 (profiles). Apply in filename order via
-- docs/SETUP_SUPABASE.md. RLS is the authorization boundary: the
-- mobile client only ever holds the public anon key.

create extension if not exists pg_trgm;

-- ---------------------------------------------------------------------------
-- amenities: reusable catalog (never hard-coded per listing)
-- ---------------------------------------------------------------------------
create table if not exists public.amenities (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  label text not null,
  icon_key text not null default 'sparkles',
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

insert into public.amenities (code, label, icon_key, sort_order) values
  ('wifi', 'Wi-Fi', 'wifi', 10),
  ('ac', 'Air conditioning', 'snowflake', 20),
  ('refrigerator', 'Refrigerator', 'refrigerator', 30),
  ('washing_machine', 'Washing machine', 'washing-machine', 40),
  ('water_purifier', 'Water purifier', 'droplets', 50),
  ('bed', 'Bed', 'bed-double', 60),
  ('wardrobe', 'Wardrobe', 'lamp', 70),
  ('study_table', 'Study table', 'book-open', 80),
  ('kitchen', 'Kitchen access', 'cooking-pot', 90),
  ('furnished_kitchen', 'Furnished kitchen', 'utensils-crossed', 100),
  ('power_backup', 'Power backup', 'zap', 110),
  ('security', 'Security guard', 'shield-check', 120),
  ('cctv', 'CCTV in common areas', 'video', 130),
  ('parking', 'Parking', 'car', 140),
  ('lift', 'Lift', 'arrow-up-down', 150),
  ('gym', 'Gym', 'dumbbell', 160),
  ('pool', 'Swimming pool', 'waves', 170),
  ('balcony', 'Balcony', 'sun', 180),
  ('garden', 'Garden', 'trees', 190),
  ('hot_water', 'Hot water / geyser', 'droplets', 200)
on conflict (code) do nothing;

-- ---------------------------------------------------------------------------
-- properties
-- ---------------------------------------------------------------------------
create table if not exists public.properties (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  -- Display snapshot of the owner (no email/phone ever exposed here).
  owner_display_name text,
  owner_avatar_url text,
  title text not null check (char_length(title) between 3 and 120),
  description text check (description is null or char_length(description) <= 4000),
  category text not null check (category in (
    'flat', 'apartment', 'independent_house', 'villa', 'studio',
    'paying_guest', 'private_room', 'shared_room', 'student_accommodation'
  )),
  listing_type text not null default 'entire_property' check (listing_type in (
    'entire_property', 'private_room', 'shared_room', 'flexible'
  )),
  status text not null default 'draft' check (status in (
    'draft', 'published', 'paused', 'rented', 'unavailable', 'archived'
  )),
  address_line text,
  locality text,
  city text not null,
  state text,
  postal_code text,
  latitude numeric(9, 6),
  longitude numeric(9, 6),
  -- configuration
  bedrooms int check (bedrooms is null or bedrooms >= 0),
  bathrooms int check (bathrooms is null or bathrooms >= 0),
  balconies int check (balconies is null or balconies >= 0),
  available_rooms int check (available_rooms is null or available_rooms >= 0),
  total_occupancy int check (total_occupancy is null or total_occupancy >= 1),
  current_occupants int check (current_occupants is null or current_occupants >= 0),
  furnishing text check (furnishing in ('unfurnished', 'semi_furnished', 'fully_furnished')),
  floor_number int,
  total_floors int check (total_floors is null or total_floors >= 1),
  parking_available boolean not null default false,
  lift_available boolean not null default false,
  -- pricing: every known recurring cost stored separately (never rent-only)
  rent_monthly numeric(12, 2) not null check (rent_monthly >= 0),
  deposit_amount numeric(12, 2) check (deposit_amount is null or deposit_amount >= 0),
  maintenance_monthly numeric(12, 2) check (maintenance_monthly is null or maintenance_monthly >= 0),
  electricity_monthly numeric(12, 2) check (electricity_monthly is null or electricity_monthly >= 0),
  electricity_billing text not null default 'unknown' check (electricity_billing in (
    'included_in_rent', 'actual_usage', 'fixed_amount', 'owner_arrangement', 'unknown'
  )),
  water_monthly numeric(12, 2) check (water_monthly is null or water_monthly >= 0),
  internet_monthly numeric(12, 2) check (internet_monthly is null or internet_monthly >= 0),
  other_recurring_monthly numeric(12, 2) check (other_recurring_monthly is null or other_recurring_monthly >= 0),
  one_time_charges numeric(12, 2) check (one_time_charges is null or one_time_charges >= 0),
  other_charges_note text,
  brokerage_amount numeric(12, 2) check (brokerage_amount is null or brokerage_amount >= 0),
  monthly_known_total numeric(12, 2) generated always as (
    rent_monthly
    + coalesce(maintenance_monthly, 0)
    + coalesce(electricity_monthly, 0)
    + coalesce(water_monthly, 0)
    + coalesce(internet_monthly, 0)
    + coalesce(other_recurring_monthly, 0)
  ) stored,
  min_rental_months int check (min_rental_months is null or min_rental_months >= 1),
  max_rental_months int check (max_rental_months is null or max_rental_months >= 1),
  check (min_rental_months is null or max_rental_months is null or min_rental_months <= max_rental_months),
  available_from date,
  rent_negotiable boolean not null default false,
  deposit_negotiable boolean not null default false,
  payment_frequency text not null default 'monthly' check (payment_frequency in ('monthly', 'quarterly', 'half_yearly', 'yearly')),
  utilities_note text,
  -- preferences / rules declared by the owner
  occupancy_type text check (occupancy_type in ('single', 'shared', 'entire_property', 'flexible')),
  student_friendly boolean not null default false,
  working_professionals_friendly boolean not null default false,
  family_friendly boolean not null default false,
  pet_policy text check (pet_policy in ('allowed', 'not_allowed', 'on_request', 'unknown')),
  smoking_policy text check (smoking_policy in ('allowed', 'outdoor_only', 'not_allowed', 'unknown')),
  guest_policy text check (guest_policy in ('allowed', 'on_request', 'not_allowed', 'unknown')),
  cooking_allowed boolean,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists properties_status_total_idx
  on public.properties (status, monthly_known_total);
create index if not exists properties_status_published_idx
  on public.properties (status, published_at desc);
create index if not exists properties_owner_status_idx
  on public.properties (owner_id, status);
create index if not exists properties_status_city_idx
  on public.properties (status, city);
create index if not exists properties_title_trgm_idx
  on public.properties using gin (title gin_trgm_ops);
create index if not exists properties_locality_trgm_idx
  on public.properties using gin (locality gin_trgm_ops);
create index if not exists properties_city_trgm_idx
  on public.properties using gin (city gin_trgm_ops);

-- ---------------------------------------------------------------------------
-- property images / amenities join / saved
-- ---------------------------------------------------------------------------
create table if not exists public.property_images (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties (id) on delete cascade,
  storage_path text not null,
  category text not null default 'other' check (category in (
    'exterior', 'living_room', 'bedroom', 'bathroom', 'kitchen', 'floor_plan', 'other'
  )),
  sort_order int not null default 0,
  is_cover boolean not null default false,
  created_at timestamptz not null default now(),
  unique (property_id, storage_path)
);

create unique index if not exists property_images_one_cover_idx
  on public.property_images (property_id) where is_cover;
create index if not exists property_images_property_order_idx
  on public.property_images (property_id, sort_order);

create table if not exists public.property_amenities (
  property_id uuid not null references public.properties (id) on delete cascade,
  amenity_id uuid not null references public.amenities (id) on delete cascade,
  primary key (property_id, amenity_id)
);

create table if not exists public.saved_properties (
  user_id uuid not null references auth.users (id) on delete cascade,
  property_id uuid not null references public.properties (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, property_id)
);
create index if not exists saved_properties_property_idx
  on public.saved_properties (property_id);

-- ---------------------------------------------------------------------------
-- enquiries / availability / visits / reports / history
-- ---------------------------------------------------------------------------
create table if not exists public.property_enquiries (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties (id) on delete cascade,
  tenant_id uuid not null references auth.users (id) on delete cascade,
  owner_id uuid not null references auth.users (id) on delete cascade,
  message text not null check (char_length(message) between 10 and 2000),
  status text not null default 'new' check (status in (
    'new', 'viewed', 'responded', 'interested', 'closed'
  )),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists enquiries_tenant_created_idx
  on public.property_enquiries (tenant_id, created_at desc);
create index if not exists enquiries_owner_status_idx
  on public.property_enquiries (owner_id, status, created_at desc);
-- One open enquiry per tenant+property (closed ones may be re-sent).
create unique index if not exists enquiries_one_open_idx
  on public.property_enquiries (tenant_id, property_id) where status <> 'closed';

create table if not exists public.owner_availability_slots (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  property_id uuid not null references public.properties (id) on delete cascade,
  slot_date date not null,
  start_time time not null,
  end_time time not null,
  is_available boolean not null default true,
  note text,
  created_at timestamptz not null default now(),
  check (end_time > start_time),
  unique (property_id, slot_date, start_time, end_time)
);
create index if not exists slots_property_date_idx
  on public.owner_availability_slots (property_id, slot_date, start_time);

create table if not exists public.property_visits (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties (id) on delete cascade,
  tenant_id uuid not null references auth.users (id) on delete cascade,
  owner_id uuid not null references auth.users (id) on delete cascade,
  slot_id uuid references public.owner_availability_slots (id) on delete set null,
  requested_date date not null,
  start_time time not null,
  end_time time not null,
  message text check (message is null or char_length(message) <= 1000),
  owner_note text check (owner_note is null or char_length(owner_note) <= 1000),
  status text not null default 'requested' check (status in (
    'requested', 'confirmed', 'rescheduled', 'cancelled', 'completed', 'declined'
  )),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_time > start_time)
);
create index if not exists visits_tenant_created_idx
  on public.property_visits (tenant_id, created_at desc);
create index if not exists visits_owner_status_date_idx
  on public.property_visits (owner_id, status, requested_date);

create table if not exists public.listing_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users (id) on delete cascade,
  property_id uuid not null references public.properties (id) on delete cascade,
  owner_id uuid not null references auth.users (id) on delete cascade,
  category text not null check (category in (
    'fake_listing', 'incorrect_pricing', 'misleading_photos',
    'incorrect_availability', 'duplicate_listing', 'suspicious_behaviour', 'other'
  )),
  description text check (description is null or char_length(description) <= 2000),
  status text not null default 'submitted' check (status in (
    'submitted', 'under_review', 'action_required', 'resolved', 'dismissed'
  )),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists listing_reports_property_status_idx
  on public.listing_reports (property_id, status);
create index if not exists listing_reports_reporter_idx
  on public.listing_reports (reporter_id, created_at desc);

create table if not exists public.property_status_history (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties (id) on delete cascade,
  changed_by uuid references auth.users (id) on delete set null,
  old_status text,
  new_status text not null,
  created_at timestamptz not null default now()
);
create index if not exists status_history_property_created_idx
  on public.property_status_history (property_id, created_at desc);

-- updated_at triggers ---------------------------------------------------------
drop trigger if exists properties_set_updated_at on public.properties;
create trigger properties_set_updated_at
  before update on public.properties
  for each row execute function public.set_updated_at();
drop trigger if exists enquiries_set_updated_at on public.property_enquiries;
create trigger enquiries_set_updated_at
  before update on public.property_enquiries
  for each row execute function public.set_updated_at();
drop trigger if exists visits_set_updated_at on public.property_visits;
create trigger visits_set_updated_at
  before update on public.property_visits
  for each row execute function public.set_updated_at();
drop trigger if exists reports_set_updated_at on public.listing_reports;
create trigger reports_set_updated_at
  before update on public.listing_reports
  for each row execute function public.set_updated_at();

-- status history (trusted: written by trigger, readable by the owner) --------
create or replace function public.log_property_status_change()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.property_status_history (property_id, changed_by, old_status, new_status)
    values (new.id, auth.uid(), null, new.status);
    return new;
  elsif old.status is distinct from new.status then
    insert into public.property_status_history (property_id, changed_by, old_status, new_status)
    values (new.id, auth.uid(), old.status, new.status);
    return new;
  end if;
  return new;
end;
$$;

drop trigger if exists properties_log_status on public.properties;
create trigger properties_log_status
  after insert or update of status on public.properties
  for each row execute function public.log_property_status_change();

-- enquiry transition guard (backend-enforced; UI mirrors these rules) -------
create or replace function public.enforce_enquiry_transition()
returns trigger
language plpgsql
as $$
begin
  if auth.uid() is null then return new; end if; -- admin/SQL operations
  if new.property_id <> old.property_id
     or new.tenant_id <> old.tenant_id
     or new.owner_id <> old.owner_id
     or new.created_at <> old.created_at then
    raise exception 'enquiry ownership fields are immutable';
  end if;
  if auth.uid() = old.owner_id then
    if new.message <> old.message then
      raise exception 'only the tenant can edit the enquiry message';
    end if;
  elsif auth.uid() = old.tenant_id then
    if new.status <> old.status and new.status <> 'closed' then
      raise exception 'tenants may only close their own enquiry';
    end if;
  else
    raise exception 'not authorized to modify this enquiry';
  end if;
  return new;
end;
$$;

drop trigger if exists enquiries_guard_transition on public.property_enquiries;
create trigger enquiries_guard_transition
  before update on public.property_enquiries
  for each row execute function public.enforce_enquiry_transition();

-- visit transition guard -------------------------------------------------------
create or replace function public.enforce_visit_transition()
returns trigger
language plpgsql
as $$
begin
  if auth.uid() is null then return new; end if;
  if new.property_id <> old.property_id
     or new.tenant_id <> old.tenant_id
     or new.owner_id <> old.owner_id
     or new.created_at <> old.created_at then
    raise exception 'visit ownership fields are immutable';
  end if;
  if old.status in ('completed', 'cancelled', 'declined') then
    raise exception 'terminal visits cannot be modified';
  end if;
  if auth.uid() = old.owner_id then
    if new.status <> old.status then
      if not (
        (old.status = 'requested' and new.status in ('confirmed', 'declined', 'rescheduled', 'cancelled'))
        or (old.status = 'confirmed' and new.status in ('rescheduled', 'cancelled', 'completed'))
        or (old.status = 'rescheduled' and new.status in ('confirmed', 'declined', 'cancelled'))
      ) then
        raise exception 'invalid visit status transition for owner';
      end if;
    end if;
    if (new.requested_date, new.start_time, new.end_time)
       is distinct from (old.requested_date, old.start_time, old.end_time)
       and new.status <> 'rescheduled' then
      raise exception 'owners may only change the visit time when rescheduling';
    end if;
  elsif auth.uid() = old.tenant_id then
    if new.status <> old.status and new.status <> 'cancelled' then
      raise exception 'tenants may only cancel their own visit request';
    end if;
    if (new.requested_date, new.start_time, new.end_time, new.owner_note)
       is distinct from (old.requested_date, old.start_time, old.end_time, old.owner_note) then
      raise exception 'tenants cannot change visit times or owner notes';
    end if;
  else
    raise exception 'not authorized to modify this visit';
  end if;
  return new;
end;
$$;

drop trigger if exists visits_guard_transition on public.property_visits;
create trigger visits_guard_transition
  before update on public.property_visits
  for each row execute function public.enforce_visit_transition();

-- visit overlap guard (SECURITY DEFINER so RLS cannot hide conflicting rows) --
create or replace function public.prevent_visit_conflict()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status not in ('requested', 'confirmed', 'rescheduled') then
    return new;
  end if;
  if exists (
    select 1 from public.property_visits v
    where v.id <> new.id
      and v.status in ('requested', 'confirmed', 'rescheduled')
      and v.requested_date = new.requested_date
      and (v.property_id = new.property_id or v.owner_id = new.owner_id)
      and v.start_time < new.end_time
      and v.end_time > new.start_time
  ) then
    raise exception 'visit time conflicts with an existing booking';
  end if;
  return new;
end;
$$;

drop trigger if exists visits_prevent_conflict on public.property_visits;
create trigger visits_prevent_conflict
  before insert or update on public.property_visits
  for each row execute function public.prevent_visit_conflict();

-- ---------------------------------------------------------------------------
-- Grants + Row Level Security
-- ---------------------------------------------------------------------------
revoke all on public.amenities from anon;
revoke all on public.properties from anon;
revoke all on public.property_images from anon;
revoke all on public.property_amenities from anon;
revoke all on public.saved_properties from anon;
revoke all on public.property_enquiries from anon;
revoke all on public.owner_availability_slots from anon;
revoke all on public.property_visits from anon;
revoke all on public.listing_reports from anon;
revoke all on public.property_status_history from anon;

grant select on public.amenities to anon, authenticated;
grant select on public.properties to anon, authenticated;
grant select on public.property_images to anon, authenticated;
grant select on public.property_amenities to anon, authenticated;
grant select, insert, update, delete on public.properties to authenticated;
grant select, insert, update, delete on public.property_images to authenticated;
grant select, insert, delete on public.property_amenities to authenticated;
grant select, insert, delete on public.saved_properties to authenticated;
grant select, insert, update on public.property_enquiries to authenticated;
grant select on public.owner_availability_slots to anon;
grant select, insert, update, delete on public.owner_availability_slots to authenticated;
grant select, insert, update on public.property_visits to authenticated;
grant select, insert on public.listing_reports to authenticated;
grant select, insert on public.property_status_history to authenticated;

alter table public.amenities enable row level security;
alter table public.properties enable row level security;
alter table public.property_images enable row level security;
alter table public.property_amenities enable row level security;
alter table public.saved_properties enable row level security;
alter table public.property_enquiries enable row level security;
alter table public.owner_availability_slots enable row level security;
alter table public.property_visits enable row level security;
alter table public.listing_reports enable row level security;
alter table public.property_status_history enable row level security;

-- amenities: public catalog read; writes are seed/admin only (Phase 5)
drop policy if exists "amenities_select_active" on public.amenities;
create policy "amenities_select_active"
  on public.amenities for select to public
  using (is_active);

-- properties: published is public; drafts/private rows owner-only
drop policy if exists "properties_select_published_or_own" on public.properties;
create policy "properties_select_published_or_own"
  on public.properties for select to public
  using (status = 'published' or owner_id = auth.uid());

drop policy if exists "properties_insert_own" on public.properties;
create policy "properties_insert_own"
  on public.properties for insert to authenticated
  with check (owner_id = auth.uid());

drop policy if exists "properties_update_own" on public.properties;
create policy "properties_update_own"
  on public.properties for update to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

drop policy if exists "properties_delete_own" on public.properties;
create policy "properties_delete_own"
  on public.properties for delete to authenticated
  using (owner_id = auth.uid());

-- images: visible with their property; writable only by that property's owner
drop policy if exists "property_images_select_visible" on public.property_images;
create policy "property_images_select_visible"
  on public.property_images for select to public
  using (exists (
    select 1 from public.properties p
    where p.id = property_id and (p.status = 'published' or p.owner_id = auth.uid())
  ));

drop policy if exists "property_images_insert_own" on public.property_images;
create policy "property_images_insert_own"
  on public.property_images for insert to authenticated
  with check (exists (
    select 1 from public.properties p where p.id = property_id and p.owner_id = auth.uid()
  ));

drop policy if exists "property_images_update_own" on public.property_images;
create policy "property_images_update_own"
  on public.property_images for update to authenticated
  using (exists (
    select 1 from public.properties p where p.id = property_id and p.owner_id = auth.uid()
  ))
  with check (exists (
    select 1 from public.properties p where p.id = property_id and p.owner_id = auth.uid()
  ));

drop policy if exists "property_images_delete_own" on public.property_images;
create policy "property_images_delete_own"
  on public.property_images for delete to authenticated
  using (exists (
    select 1 from public.properties p where p.id = property_id and p.owner_id = auth.uid()
  ));

-- property amenities: same visibility/write model as images
drop policy if exists "property_amenities_select_visible" on public.property_amenities;
create policy "property_amenities_select_visible"
  on public.property_amenities for select to public
  using (exists (
    select 1 from public.properties p
    where p.id = property_id and (p.status = 'published' or p.owner_id = auth.uid())
  ));

drop policy if exists "property_amenities_insert_own" on public.property_amenities;
create policy "property_amenities_insert_own"
  on public.property_amenities for insert to authenticated
  with check (exists (
    select 1 from public.properties p where p.id = property_id and p.owner_id = auth.uid()
  ));

drop policy if exists "property_amenities_delete_own" on public.property_amenities;
create policy "property_amenities_delete_own"
  on public.property_amenities for delete to authenticated
  using (exists (
    select 1 from public.properties p where p.id = property_id and p.owner_id = auth.uid()
  ));

-- saved properties: strictly own rows
drop policy if exists "saved_select_own" on public.saved_properties;
create policy "saved_select_own"
  on public.saved_properties for select to authenticated
  using (user_id = auth.uid());
drop policy if exists "saved_insert_own" on public.saved_properties;
create policy "saved_insert_own"
  on public.saved_properties for insert to authenticated
  with check (user_id = auth.uid());
drop policy if exists "saved_delete_own" on public.saved_properties;
create policy "saved_delete_own"
  on public.saved_properties for delete to authenticated
  using (user_id = auth.uid());

-- enquiries: tenant + related owner only; insert must match the property owner
drop policy if exists "enquiries_select_participants" on public.property_enquiries;
create policy "enquiries_select_participants"
  on public.property_enquiries for select to authenticated
  using (tenant_id = auth.uid() or owner_id = auth.uid());

drop policy if exists "enquiries_insert_matching" on public.property_enquiries;
create policy "enquiries_insert_matching"
  on public.property_enquiries for insert to authenticated
  with check (
    tenant_id = auth.uid()
    and exists (
      select 1 from public.properties p
      where p.id = property_id and p.owner_id = owner_id and p.status = 'published'
    )
  );

drop policy if exists "enquiries_update_tenant" on public.property_enquiries;
create policy "enquiries_update_tenant"
  on public.property_enquiries for update to authenticated
  using (tenant_id = auth.uid())
  with check (tenant_id = auth.uid());

drop policy if exists "enquiries_update_owner" on public.property_enquiries;
create policy "enquiries_update_owner"
  on public.property_enquiries for update to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

-- availability slots: owners manage theirs; signed-in users browse open slots
drop policy if exists "slots_select_open_or_own" on public.owner_availability_slots;
create policy "slots_select_open_or_own"
  on public.owner_availability_slots for select to public
  using (is_available or owner_id = auth.uid());

drop policy if exists "slots_insert_own" on public.owner_availability_slots;
create policy "slots_insert_own"
  on public.owner_availability_slots for insert to authenticated
  with check (owner_id = auth.uid() and exists (
    select 1 from public.properties p where p.id = property_id and p.owner_id = auth.uid()
  ));

drop policy if exists "slots_update_own" on public.owner_availability_slots;
create policy "slots_update_own"
  on public.owner_availability_slots for update to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

drop policy if exists "slots_delete_own" on public.owner_availability_slots;
create policy "slots_delete_own"
  on public.owner_availability_slots for delete to authenticated
  using (owner_id = auth.uid());

-- visits: participants only; insert must match the property owner
drop policy if exists "visits_select_participants" on public.property_visits;
create policy "visits_select_participants"
  on public.property_visits for select to authenticated
  using (tenant_id = auth.uid() or owner_id = auth.uid());

drop policy if exists "visits_insert_matching" on public.property_visits;
create policy "visits_insert_matching"
  on public.property_visits for insert to authenticated
  with check (
    tenant_id = auth.uid()
    and exists (
      select 1 from public.properties p
      where p.id = property_id and p.owner_id = owner_id and p.status = 'published'
    )
  );

drop policy if exists "visits_update_tenant" on public.property_visits;
create policy "visits_update_tenant"
  on public.property_visits for update to authenticated
  using (tenant_id = auth.uid())
  with check (tenant_id = auth.uid());

drop policy if exists "visits_update_owner" on public.property_visits;
create policy "visits_update_owner"
  on public.property_visits for update to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

-- reports: reporter files and follows their own report; owners/admins do
-- not learn reporter identities here (moderation arrives in Phase 5)
drop policy if exists "reports_select_own" on public.listing_reports;
create policy "reports_select_own"
  on public.listing_reports for select to authenticated
  using (reporter_id = auth.uid());

drop policy if exists "reports_insert_matching" on public.listing_reports;
create policy "reports_insert_matching"
  on public.listing_reports for insert to authenticated
  with check (
    reporter_id = auth.uid()
    and exists (
      select 1 from public.properties p
      where p.id = property_id and p.owner_id = owner_id and p.status = 'published'
    )
  );

-- status history: owner reads own; trigger-written rows insert as the owner
drop policy if exists "status_history_select_own" on public.property_status_history;
create policy "status_history_select_own"
  on public.property_status_history for select to authenticated
  using (exists (
    select 1 from public.properties p where p.id = property_id and p.owner_id = auth.uid()
  ));

drop policy if exists "status_history_insert_own" on public.property_status_history;
create policy "status_history_insert_own"
  on public.property_status_history for insert to authenticated
  with check (exists (
    select 1 from public.properties p where p.id = property_id and p.owner_id = auth.uid()
  ));

-- ---------------------------------------------------------------------------
-- property-images storage bucket: public read, owner-folder writes
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('property-images', 'property-images', true)
on conflict (id) do nothing;

drop policy if exists "property_images_bucket_select_public" on storage.objects;
create policy "property_images_bucket_select_public"
  on storage.objects for select to public
  using (bucket_id = 'property-images');

drop policy if exists "property_images_bucket_insert_own_folder" on storage.objects;
create policy "property_images_bucket_insert_own_folder"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'property-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "property_images_bucket_update_own_folder" on storage.objects;
create policy "property_images_bucket_update_own_folder"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'property-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'property-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "property_images_bucket_delete_own_folder" on storage.objects;
create policy "property_images_bucket_delete_own_folder"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'property-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
