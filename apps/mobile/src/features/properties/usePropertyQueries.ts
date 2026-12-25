import { useInfiniteQuery, useQuery } from '@tanstack/react-query';

import { isSupabaseConfigured } from '@/constants/config';
import { DEMO_MODE_ENABLED, isDemoPropertyId, mergeDemoProperties } from '@/demo/demoData';
import {
  fetchAmenities,
  fetchOwnProperties,
  fetchPropertiesPage,
  fetchPropertyById,
  fetchSavedPropertyIds,
  PROPERTY_PAGE_SIZE,
} from '@/services/propertyService';
import {
  fetchMyEnquiries as fetchEngagementMyEnquiries,
  fetchMyVisits as fetchEngagementMyVisits,
  fetchOwnerEnquiries as fetchEngagementOwnerEnquiries,
  fetchOwnerVisits as fetchEngagementOwnerVisits,
  fetchOwnSlots,
  fetchSlotsForProperty,
} from '@/services/engagementService';

import type { PropertyFilters } from './propertyFilters';
import type { PropertySortKey } from './propertyConstants';
import { normalizeFilters } from './propertyFilters';
import { toISODate } from './visitUtils';

export function useInfiniteProperties(filters: PropertyFilters, sort: PropertySortKey) {
  const normalized = normalizeFilters(filters);
  return useInfiniteQuery({
    queryKey: ['properties', normalized, sort],
    queryFn: async ({ pageParam }) => {
      const page = await fetchPropertiesPage(normalized, sort, pageParam);
      return mergeDemoProperties(page, normalized, sort);
    },
    initialPageParam: 0,
    getNextPageParam: (lastPage) => (lastPage.hasMore ? lastPage.page + 1 : undefined),
    enabled: isSupabaseConfigured || DEMO_MODE_ENABLED,
  });
}

export function usePropertyDetail(id: string | null | undefined) {
  return useQuery({
    queryKey: ['property', id],
    queryFn: () => fetchPropertyById(id as string),
    enabled: Boolean(id) &&
      (isSupabaseConfigured || (DEMO_MODE_ENABLED && isDemoPropertyId(id ?? ''))),
  });
}

export function useAmenities() {
  return useQuery({
    queryKey: ['amenities'],
    queryFn: fetchAmenities,
    enabled: isSupabaseConfigured,
    staleTime: 5 * 60_000,
  });
}

export function useSavedPropertyIds(userId: string | null | undefined) {
  return useQuery({
    queryKey: ['saved-property-ids', userId],
    queryFn: () => fetchSavedPropertyIds(userId as string),
    enabled: Boolean(userId) && isSupabaseConfigured,
  });
}

export function useOwnProperties(userId: string | null | undefined) {
  return useQuery({
    queryKey: ['own-properties', userId],
    queryFn: () => fetchOwnProperties(userId as string),
    enabled: Boolean(userId) && isSupabaseConfigured,
  });
}

export function useMyEnquiries(userId: string | null | undefined) {
  return useQuery({
    queryKey: ['my-enquiries', userId],
    queryFn: () => fetchEngagementMyEnquiries(userId as string),
    enabled: Boolean(userId) && isSupabaseConfigured,
  });
}

export function useOwnerEnquiries(userId: string | null | undefined) {
  return useQuery({
    queryKey: ['owner-enquiries', userId],
    queryFn: () => fetchEngagementOwnerEnquiries(userId as string),
    enabled: Boolean(userId) && isSupabaseConfigured,
  });
}

export function useMyVisits(userId: string | null | undefined) {
  return useQuery({
    queryKey: ['my-visits', userId],
    queryFn: () => fetchEngagementMyVisits(userId as string),
    enabled: Boolean(userId) && isSupabaseConfigured,
  });
}

export function useOwnerVisits(userId: string | null | undefined) {
  return useQuery({
    queryKey: ['owner-visits', userId],
    queryFn: () => fetchEngagementOwnerVisits(userId as string),
    enabled: Boolean(userId) && isSupabaseConfigured,
  });
}

export function useSlotsForProperty(propertyId: string | null | undefined) {
  return useQuery({
    queryKey: ['property-slots', propertyId],
    queryFn: () => fetchSlotsForProperty(propertyId as string, toISODate(new Date())),
    enabled: Boolean(propertyId) && isSupabaseConfigured,
  });
}

export function useOwnSlots(userId: string | null | undefined, propertyId?: string) {
  return useQuery({
    queryKey: ['own-slots', userId, propertyId ?? 'all'],
    queryFn: () => fetchOwnSlots(userId as string, propertyId),
    enabled: Boolean(userId) && isSupabaseConfigured,
  });
}

export { PROPERTY_PAGE_SIZE };
