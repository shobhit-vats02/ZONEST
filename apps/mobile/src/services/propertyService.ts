import { BACKEND_NOT_CONFIGURED_MESSAGE, isSupabaseConfigured } from '@/constants/config';
import {
  countActiveFilters,
  createDefaultFilters,
  normalizeFilters,
  parseFilterBudget,
  sanitizeSearchText,
  type PropertyFilters,
} from '@/features/properties/propertyFilters';
import type { PropertySortKey } from '@/features/properties/propertyConstants';
import type {
  Amenity,
  Property,
  PropertyImage,
  PropertyWithMedia,
} from '@/features/properties/propertyTypes';
import { rankProperties } from '@/features/properties/ranking';
import { toISODate } from '@/features/properties/visitUtils';
import { getDemoProperty } from '@/demo/demoData';

import { getSupabaseClient } from './supabase';

export const PROPERTY_PAGE_SIZE = 20;
/** Candidate pool scanned for ranked (recommended/relevance) ordering. */
const RANKING_CANDIDATE_LIMIT = 100;

function requireClient() {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error(BACKEND_NOT_CONFIGURED_MESSAGE);
  return supabase;
}

export function propertyImagePublicUrl(storagePath: string): string | null {
  const supabase = getSupabaseClient();
  if (!supabase) return null;
  return supabase.storage.from('property-images').getPublicUrl(storagePath).data.publicUrl;
}

interface MediaSummary {
  coverUrl: string | null;
  imageCount: number;
  amenityCodes: string[];
  amenityLabels: string[];
}

async function fetchMediaSummaries(ids: string[]): Promise<Map<string, MediaSummary>> {
  const summaries = new Map<string, MediaSummary>();
  if (ids.length === 0) return summaries;
  const supabase = requireClient();

  for (const id of ids) {
    summaries.set(id, { coverUrl: null, imageCount: 0, amenityCodes: [], amenityLabels: [] });
  }

  const { data: imageRows, error: imageError } = await supabase
    .from('property_images')
    .select('property_id, storage_path, sort_order, is_cover')
    .in('property_id', ids)
    .order('sort_order', { ascending: true });
  if (imageError) throw new Error(imageError.message);

  const images = (imageRows ?? []) as unknown as Pick<
    PropertyImage,
    'property_id' | 'storage_path' | 'sort_order' | 'is_cover'
  >[];
  const seenCover = new Set<string>();
  for (const image of images) {
    const summary = summaries.get(image.property_id);
    if (!summary) continue;
    summary.imageCount += 1;
    if (!seenCover.has(image.property_id) && (image.is_cover || summary.imageCount === 1)) {
      // First row wins by sort order; an explicit cover (any position)
      // replaces the implicit first-image cover when encountered first
      // in cover-marked rows — handled by preferring is_cover rows:
      if (image.is_cover || !summary.coverUrl) {
        summary.coverUrl = propertyImagePublicUrl(image.storage_path);
        if (image.is_cover) seenCover.add(image.property_id);
      }
    }
  }
  // Prefer an explicitly flagged cover even if it is not the first image.
  for (const image of images) {
    if (!image.is_cover) continue;
    const summary = summaries.get(image.property_id);
    if (summary) summary.coverUrl = propertyImagePublicUrl(image.storage_path);
  }

  const { data: amenityRows, error: amenityError } = await supabase
    .from('property_amenities')
    .select('property_id, amenities(code, label)')
    .in('property_id', ids);
  if (amenityError) throw new Error(amenityError.message);

  interface AmenityJoinRow {
    property_id: string;
    amenities: { code: string; label: string } | null;
  }
  for (const row of (amenityRows ?? []) as unknown as AmenityJoinRow[]) {
    const summary = summaries.get(row.property_id);
    if (summary && row.amenities) {
      summary.amenityCodes.push(row.amenities.code);
      summary.amenityLabels.push(row.amenities.label);
    }
  }

  return summaries;
}

export async function fetchCoverUrlsByPropertyIds(
  ids: string[],
): Promise<Map<string, string | null>> {
  const summaries = await fetchMediaSummaries(ids);
  const result = new Map<string, string | null>();
  for (const id of ids) result.set(id, summaries.get(id)?.coverUrl ?? null);
  return result;
}

async function assembleProperties(rows: Property[]): Promise<PropertyWithMedia[]> {
  if (rows.length === 0) return [];
  const summaries = await fetchMediaSummaries(rows.map((row) => row.id));
  return rows.map((row) => {
    const summary = summaries.get(row.id);
    return {
      ...row,
      cover_image_url: summary?.coverUrl ?? null,
      image_count: summary?.imageCount ?? 0,
      amenity_codes: summary?.amenityCodes ?? [],
      amenity_labels: summary?.amenityLabels ?? [],
    };
  });
}

export interface PropertyPage {
  items: PropertyWithMedia[];
  total: number;
  hasMore: boolean;
  page: number;
}

async function resolveAmenityPropertyIds(amenityCodes: string[]): Promise<string[]> {
  const supabase = requireClient();
  const { data: amenityData, error } = await supabase
    .from('amenities')
    .select('id, code')
    .in('code', amenityCodes);
  if (error) throw new Error(error.message);
  const amenities = (amenityData ?? []) as unknown as Pick<Amenity, 'id' | 'code'>[];
  if (amenities.length !== amenityCodes.length) return [];
  const amenityIds = amenities.map((amenity) => amenity.id);

  const { data: linkData, error: linkError } = await supabase
    .from('property_amenities')
    .select('property_id, amenity_id')
    .in('amenity_id', amenityIds);
  if (linkError) throw new Error(linkError.message);

  const counts = new Map<string, Set<string>>();
  for (const row of (linkData ?? []) as unknown as { property_id: string; amenity_id: string }[]) {
    const existing = counts.get(row.property_id) ?? new Set<string>();
    existing.add(row.amenity_id);
    counts.set(row.property_id, existing);
  }
  // AND semantics: a property must carry every requested amenity.
  return [...counts.entries()]
    .filter(([, owned]) => owned.size === amenityIds.length)
    .map(([propertyId]) => propertyId);
}

export async function fetchPropertiesPage(
  rawFilters: PropertyFilters,
  sort: PropertySortKey,
  page: number,
): Promise<PropertyPage> {
  if (!isSupabaseConfigured) {
    return { items: [], total: 0, hasMore: false, page };
  }
  const supabase = requireClient();
  const filters = normalizeFilters(rawFilters);
  const from = page * PROPERTY_PAGE_SIZE;
  const to = from + PROPERTY_PAGE_SIZE - 1;

  let amenityPropertyIds: string[] | null = null;
  if (filters.amenityCodes.length > 0) {
    amenityPropertyIds = await resolveAmenityPropertyIds(filters.amenityCodes);
    if (amenityPropertyIds.length === 0) {
      return { items: [], total: 0, hasMore: false, page };
    }
  }

  let query = supabase
    .from('properties')
    .select('*', { count: 'exact' })
    .eq('status', 'published');

  const searchText = sanitizeSearchText(filters.query);
  if (searchText) {
    query = query.or(
      `title.ilike.%${searchText}%,locality.ilike.%${searchText}%,city.ilike.%${searchText}%,address_line.ilike.%${searchText}%,postal_code.ilike.%${searchText}%`,
    );
  }
  if (filters.city) query = query.ilike('city', `%${filters.city}%`);
  if (filters.locality) query = query.ilike('locality', `%${filters.locality}%`);

  const minTotal = parseFilterBudget(filters.minTotalText);
  const maxTotal = parseFilterBudget(filters.maxTotalText);
  if (minTotal != null) query = query.gte('monthly_known_total', minTotal);
  if (maxTotal != null) query = query.lte('monthly_known_total', maxTotal);

  if (filters.categories.length > 0) query = query.in('category', filters.categories);
  if (filters.listingTypes.length > 0) query = query.in('listing_type', filters.listingTypes);
  if (filters.furnishings.length > 0) query = query.in('furnishing', filters.furnishings);
  if (filters.occupancyTypes.length > 0) {
    query = query.in('occupancy_type', filters.occupancyTypes);
  }
  if (filters.bedroomsMin != null) query = query.gte('bedrooms', filters.bedroomsMin);
  if (filters.bathroomsMin != null) query = query.gte('bathrooms', filters.bathroomsMin);

  const availableBy = filters.availableBy ?? (filters.availableNow ? toISODate(new Date()) : null);
  if (availableBy) {
    query = query.or(`available_from.is.null,available_from.lte.${availableBy}`);
  }
  if (filters.studentsOnly) query = query.eq('student_friendly', true);
  if (filters.petFriendlyOnly) query = query.in('pet_policy', ['allowed', 'on_request']);
  if (amenityPropertyIds) query = query.in('id', amenityPropertyIds);

  if (sort === 'recommended' || sort === 'relevance') {
    const { data, error, count } = await query
      .order('published_at', { ascending: false, nullsFirst: false })
      .limit(RANKING_CANDIDATE_LIMIT);
    if (error) throw new Error(error.message);
    const assembled = await assembleProperties((data ?? []) as unknown as Property[]);
    const ranked = rankProperties(assembled, {
      query: filters.query,
      maxTotal,
    });
    const total = count ?? ranked.length;
    return {
      items: ranked.slice(from, to + 1),
      total,
      hasMore: to + 1 < ranked.length,
      page,
    };
  }

  let ordered = query;
  if (sort === 'lowest_total') {
    ordered = ordered
      .order('monthly_known_total', { ascending: true })
      .order('published_at', { ascending: false, nullsFirst: false });
  } else if (sort === 'highest_total') {
    ordered = ordered
      .order('monthly_known_total', { ascending: false })
      .order('published_at', { ascending: false, nullsFirst: false });
  } else if (sort === 'recently_updated') {
    ordered = ordered.order('updated_at', { ascending: false });
  } else {
    ordered = ordered.order('published_at', { ascending: false, nullsFirst: false });
  }

  const { data, error, count } = await ordered.range(from, to);
  if (error) throw new Error(error.message);
  const items = await assembleProperties((data ?? []) as unknown as Property[]);
  const total = count ?? items.length;
  return { items, total, hasMore: to + 1 < total, page };
}

export async function fetchPropertyById(id: string): Promise<PropertyWithMedia | null> {
  const demo = getDemoProperty(id);
  if (demo) return demo;
  if (!isSupabaseConfigured) return null;
  const supabase = requireClient();
  const { data, error } = await supabase
    .from('properties')
    .select('*')
    .eq('id', id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  const assembled = await assembleProperties([data as unknown as Property]);
  return assembled[0] ?? null;
}

export async function fetchAmenities(): Promise<Amenity[]> {
  if (!isSupabaseConfigured) return [];
  const supabase = requireClient();
  const { data, error } = await supabase
    .from('amenities')
    .select('*')
    .eq('is_active', true)
    .order('sort_order', { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as Amenity[];
}

export async function fetchFeaturedProperties(limit = 6): Promise<PropertyWithMedia[]> {
  if (!isSupabaseConfigured) return [];
  const supabase = requireClient();
  const { data, error } = await supabase
    .from('properties')
    .select('*')
    .eq('status', 'published')
    .order('published_at', { ascending: false, nullsFirst: false })
    .limit(50);
  if (error) throw new Error(error.message);
  const assembled = await assembleProperties((data ?? []) as unknown as Property[]);
  return rankProperties(assembled).slice(0, limit);
}

export async function fetchRecentlyAddedProperties(limit = 6): Promise<PropertyWithMedia[]> {
  if (!isSupabaseConfigured) return [];
  const supabase = requireClient();
  const { data, error } = await supabase
    .from('properties')
    .select('*')
    .eq('status', 'published')
    .order('published_at', { ascending: false, nullsFirst: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  return assembleProperties((data ?? []) as unknown as Property[]);
}

export async function fetchSimilarProperties(
  property: PropertyWithMedia,
  limit = 6,
): Promise<PropertyWithMedia[]> {
  if (!isSupabaseConfigured) return [];
  const supabase = requireClient();
  const { data, error } = await supabase
    .from('properties')
    .select('*')
    .eq('status', 'published')
    .neq('id', property.id)
    .eq('city', property.city)
    .eq('category', property.category)
    .order('published_at', { ascending: false, nullsFirst: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  const similar = await assembleProperties((data ?? []) as unknown as Property[]);
  if (similar.length >= limit) return similar;

  const { data: fillData, error: fillError } = await supabase
    .from('properties')
    .select('*')
    .eq('status', 'published')
    .neq('id', property.id)
    .order('published_at', { ascending: false, nullsFirst: false })
    .limit(limit * 2);
  if (fillError) throw new Error(fillError.message);
  const fill = await assembleProperties((fillData ?? []) as unknown as Property[]);
  const seen = new Set(similar.map((item) => item.id));
  return [...similar, ...fill.filter((item) => !seen.has(item.id))].slice(0, limit);
}

export async function fetchLocationSuggestions(
  prefix: string,
  field: 'city' | 'locality',
): Promise<string[]> {
  if (!isSupabaseConfigured || prefix.trim().length < 2) return [];
  const supabase = requireClient();
  const { data, error } = await supabase
    .from('properties')
    .select(field)
    .eq('status', 'published')
    .ilike(field, `%${prefix.trim()}%`)
    .limit(20);
  if (error) throw new Error(error.message);
  const values = ((data ?? []) as unknown as Record<string, string | null>[]).map(
    (row) => row[field],
  );
  return [...new Set(values.filter((value): value is string => Boolean(value)))].sort().slice(0, 8);
}

export async function fetchPropertyImages(propertyId: string): Promise<PropertyImage[]> {
  if (!isSupabaseConfigured) return [];
  const supabase = requireClient();
  const { data, error } = await supabase
    .from('property_images')
    .select('*')
    .eq('property_id', propertyId)
    .order('sort_order', { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as PropertyImage[];
}

export async function fetchOwnProperties(userId: string): Promise<PropertyWithMedia[]> {
  if (!isSupabaseConfigured) return [];
  const supabase = requireClient();
  const { data, error } = await supabase
    .from('properties')
    .select('*')
    .eq('owner_id', userId)
    .order('updated_at', { ascending: false });
  if (error) throw new Error(error.message);
  return assembleProperties((data ?? []) as unknown as Property[]);
}

export async function fetchSavedPropertyIds(userId: string): Promise<string[]> {
  if (!isSupabaseConfigured) return [];
  const supabase = requireClient();
  const { data, error } = await supabase
    .from('saved_properties')
    .select('property_id')
    .eq('user_id', userId);
  if (error) throw new Error(error.message);
  return ((data ?? []) as unknown as { property_id: string }[]).map((row) => row.property_id);
}

export async function toggleSavedProperty(
  userId: string,
  propertyId: string,
  currentlySaved: boolean,
): Promise<boolean> {
  const supabase = requireClient();
  if (currentlySaved) {
    const { error } = await supabase
      .from('saved_properties')
      .delete()
      .eq('user_id', userId)
      .eq('property_id', propertyId);
    if (error) throw new Error(error.message);
    return false;
  }
  const { error } = await supabase
    .from('saved_properties')
    .insert({ user_id: userId, property_id: propertyId });
  if (error) throw new Error(error.message);
  return true;
}

export async function fetchSavedProperties(userId: string): Promise<PropertyWithMedia[]> {
  if (!isSupabaseConfigured) return [];
  const supabase = requireClient();
  const { data, error } = await supabase
    .from('saved_properties')
    .select('property_id, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  const savedRows = (data ?? []) as unknown as { property_id: string }[];
  if (savedRows.length === 0) return [];
  const ids = savedRows.map((row) => row.property_id);
  const { data: propertyData, error: propertyError } = await supabase
    .from('properties')
    .select('*')
    .in('id', ids);
  if (propertyError) throw new Error(propertyError.message);
  const assembled = await assembleProperties((propertyData ?? []) as unknown as Property[]);
  const byId = new Map(assembled.map((property) => [property.id, property]));
  return ids
    .map((id) => byId.get(id))
    .filter((property): property is PropertyWithMedia => Boolean(property));
}

export { countActiveFilters, createDefaultFilters };
