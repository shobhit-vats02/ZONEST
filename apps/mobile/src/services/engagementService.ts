import { BACKEND_NOT_CONFIGURED_MESSAGE } from '@/constants/config';
import type {
  AvailabilitySlot,
  EnquiryStatus,
  PropertyEnquiry,
  PropertyVisit,
  VisitStatus,
} from '@/features/properties/propertyTypes';
import { timesOverlap, type VisitWindow } from '@/features/properties/visitUtils';

import { fetchCoverUrlsByPropertyIds } from './propertyService';
import { getSupabaseClient } from './supabase';
import { trackEvent } from './analyticsService';

function requireClient() {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error(BACKEND_NOT_CONFIGURED_MESSAGE);
  return supabase;
}

/** User-facing copy for service failures — never raw DB errors. */
export function readableServiceError(error: unknown, fallback: string): string {
  const message = error instanceof Error ? error.message : '';
  if (message.includes('conflicts with an existing booking')) {
    return 'That time conflicts with an existing visit for this home. Please pick another time.';
  }
  if (message.includes('enquiries_one_open_idx') || message.includes('duplicate key')) {
    return 'You already have an open enquiry for this home.';
  }
  if (message.includes('violates row-level security') || message.includes('permission denied')) {
    return 'You don’t have permission to do that for this listing.';
  }
  if (message.includes(BACKEND_NOT_CONFIGURED_MESSAGE)) return BACKEND_NOT_CONFIGURED_MESSAGE;
  return fallback;
}

// --- Enquiries ----------------------------------------------------------------

export async function createEnquiry(input: {
  tenantId: string;
  ownerId: string;
  propertyId: string;
  message: string;
}): Promise<PropertyEnquiry> {
  const supabase = requireClient();
  const { data, error } = await supabase
    .from('property_enquiries')
    .insert({
      tenant_id: input.tenantId,
      owner_id: input.ownerId,
      property_id: input.propertyId,
      message: input.message.trim(),
    })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data as unknown as PropertyEnquiry;
}

interface EnquiryJoinRow extends PropertyEnquiry {
  property: {
    title: string;
    city: string | null;
    locality: string | null;
    monthly_known_total: number;
  } | null;
}

async function withPropertySummaries(rows: EnquiryJoinRow[]) {
  const covers = await fetchCoverUrlsByPropertyIds(rows.map((row) => row.property_id));
  return rows.map((row) => ({
    ...row,
    property: undefined,
    property_title: row.property?.title ?? 'Property',
    property_city: row.property?.city ?? null,
    property_locality: row.property?.locality ?? null,
    monthly_known_total: row.property ? Number(row.property.monthly_known_total) : 0,
    cover_image_url: covers.get(row.property_id) ?? null,
  }));
}

const ENQUIRY_SELECT =
  '*, property:properties(title, city, locality, monthly_known_total)';

export async function fetchMyEnquiries(tenantId: string) {
  const supabase = requireClient();
  const { data, error } = await supabase
    .from('property_enquiries')
    .select(ENQUIRY_SELECT)
    .eq('tenant_id', tenantId)
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return withPropertySummaries((data ?? []) as unknown as EnquiryJoinRow[]);
}

export async function fetchOwnerEnquiries(ownerId: string) {
  const supabase = requireClient();
  const { data, error } = await supabase
    .from('property_enquiries')
    .select(ENQUIRY_SELECT)
    .eq('owner_id', ownerId)
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return withPropertySummaries((data ?? []) as unknown as EnquiryJoinRow[]);
}

export async function updateEnquiryStatus(
  enquiryId: string,
  status: EnquiryStatus,
): Promise<PropertyEnquiry> {
  const supabase = requireClient();
  const { data, error } = await supabase
    .from('property_enquiries')
    .update({ status })
    .eq('id', enquiryId)
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data as unknown as PropertyEnquiry;
}

// --- Visits ---------------------------------------------------------------------

export async function createVisit(input: {
  tenantId: string;
  ownerId: string;
  propertyId: string;
  window: VisitWindow;
  message?: string;
  slotId?: string | null;
}): Promise<PropertyVisit> {
  const supabase = requireClient();

  // Friendly pre-check against the tenant's own active visits. The DB
  // trigger is authoritative across all tenants/owners (RLS would hide
  // other tenants' rows from this query, hence the trigger backstop).
  const { data: ownVisits, error: ownError } = await supabase
    .from('property_visits')
    .select('requested_date, start_time, end_time')
    .eq('tenant_id', input.tenantId)
    .eq('requested_date', input.window.date)
    .in('status', ['requested', 'confirmed', 'rescheduled']);
  if (ownError) throw new Error(ownError.message);
  const clash = ((ownVisits ?? []) as unknown as PropertyVisit[]).some((visit) =>
    timesOverlap(
      input.window.startTime,
      input.window.endTime,
      visit.start_time,
      visit.end_time,
    ),
  );
  if (clash) {
    throw new Error('conflicts with an existing booking (your own visit overlaps this time)');
  }

  const { data, error } = await supabase
    .from('property_visits')
    .insert({
      tenant_id: input.tenantId,
      owner_id: input.ownerId,
      property_id: input.propertyId,
      slot_id: input.slotId ?? null,
      requested_date: input.window.date,
      start_time: input.window.startTime,
      end_time: input.window.endTime,
      message: input.message?.trim() ? input.message.trim() : null,
    })
    .select()
    .single();
  if (error) throw new Error(error.message);
  trackEvent('visit_booked', input.tenantId, { propertyId: input.propertyId });
  return data as unknown as PropertyVisit;
}

interface VisitJoinRow extends PropertyVisit {
  property: {
    title: string;
    city: string | null;
    locality: string | null;
    monthly_known_total: number;
  } | null;
}

const VISIT_SELECT =
  '*, property:properties(title, city, locality, monthly_known_total)';

async function withVisitSummaries(rows: VisitJoinRow[]) {
  const covers = await fetchCoverUrlsByPropertyIds(rows.map((row) => row.property_id));
  return rows.map((row) => ({
    ...row,
    property: undefined,
    property_title: row.property?.title ?? 'Property',
    property_city: row.property?.city ?? null,
    property_locality: row.property?.locality ?? null,
    monthly_known_total: row.property ? Number(row.property.monthly_known_total) : 0,
    cover_image_url: covers.get(row.property_id) ?? null,
  }));
}

export async function fetchMyVisits(tenantId: string) {
  const supabase = requireClient();
  const { data, error } = await supabase
    .from('property_visits')
    .select(VISIT_SELECT)
    .eq('tenant_id', tenantId)
    .order('requested_date', { ascending: true })
    .order('start_time', { ascending: true });
  if (error) throw new Error(error.message);
  return withVisitSummaries((data ?? []) as unknown as VisitJoinRow[]);
}

export async function fetchOwnerVisits(ownerId: string) {
  const supabase = requireClient();
  const { data, error } = await supabase
    .from('property_visits')
    .select(VISIT_SELECT)
    .eq('owner_id', ownerId)
    .order('requested_date', { ascending: true })
    .order('start_time', { ascending: true });
  if (error) throw new Error(error.message);
  return withVisitSummaries((data ?? []) as unknown as VisitJoinRow[]);
}

export async function updateVisit(
  visitId: string,
  patch: Partial<
    Pick<
      PropertyVisit,
      'status' | 'requested_date' | 'start_time' | 'end_time' | 'message' | 'owner_note' | 'slot_id'
    >
  >,
): Promise<PropertyVisit> {
  const supabase = requireClient();
  const { data, error } = await supabase
    .from('property_visits')
    .update(patch)
    .eq('id', visitId)
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data as unknown as PropertyVisit;
}

export async function cancelVisit(visitId: string): Promise<PropertyVisit> {
  return updateVisit(visitId, { status: 'cancelled' satisfies VisitStatus });
}

// --- Availability slots -----------------------------------------------------------

export async function fetchSlotsForProperty(
  propertyId: string,
  fromDateISO: string,
): Promise<AvailabilitySlot[]> {
  const supabase = requireClient();
  const { data, error } = await supabase
    .from('owner_availability_slots')
    .select('*')
    .eq('property_id', propertyId)
    .eq('is_available', true)
    .gte('slot_date', fromDateISO)
    .order('slot_date', { ascending: true })
    .order('start_time', { ascending: true })
    .limit(60);
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as AvailabilitySlot[];
}

export async function fetchOwnSlots(
  ownerId: string,
  propertyId?: string,
): Promise<AvailabilitySlot[]> {
  const supabase = requireClient();
  let query = supabase
    .from('owner_availability_slots')
    .select('*')
    .eq('owner_id', ownerId)
    .order('slot_date', { ascending: true })
    .order('start_time', { ascending: true });
  if (propertyId) query = query.eq('property_id', propertyId);
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as AvailabilitySlot[];
}

export async function createSlot(input: {
  ownerId: string;
  propertyId: string;
  date: string;
  startTime: string;
  endTime: string;
  note?: string;
}): Promise<AvailabilitySlot> {
  const supabase = requireClient();
  const { data, error } = await supabase
    .from('owner_availability_slots')
    .insert({
      owner_id: input.ownerId,
      property_id: input.propertyId,
      slot_date: input.date,
      start_time: input.startTime,
      end_time: input.endTime,
      note: input.note?.trim() ? input.note.trim() : null,
    })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data as unknown as AvailabilitySlot;
}

export async function deleteSlot(slotId: string): Promise<void> {
  const supabase = requireClient();
  const { error } = await supabase.from('owner_availability_slots').delete().eq('id', slotId);
  if (error) throw new Error(error.message);
}

// --- Reports ---------------------------------------------------------------------

export async function createListingReport(input: {
  reporterId: string;
  propertyId: string;
  ownerId: string;
  category: string;
  description?: string;
}): Promise<void> {
  const supabase = requireClient();
  const { error } = await supabase.from('listing_reports').insert({
    reporter_id: input.reporterId,
    property_id: input.propertyId,
    owner_id: input.ownerId,
    category: input.category,
    description: input.description?.trim() ? input.description.trim() : null,
  });
  if (error) throw new Error(error.message);
}
