import { rankProperties } from '@/features/properties/ranking';
import {
  normalizeFilters,
  parseFilterBudget,
  type PropertyFilters,
} from '@/features/properties/propertyFilters';
import type { PropertySortKey } from '@/features/properties/propertyConstants';
import type { PropertyWithMedia } from '@/features/properties/propertyTypes';

import { DEMO_MODE_ENABLED } from './demoConfig';
import { DEMO_PROPERTIES } from './demoProperties';
import { DEMO_ROOMMATES } from './demoRoommates';

export function isDemoPropertyId(id: string): boolean {
  return id.startsWith('demo-property-');
}

export function isDemoRoommateId(id: string): boolean {
  return id.startsWith('demo-roommate-');
}

export function isDemoGroupId(id: string): boolean {
  return id.startsWith('demo-group-');
}

export function getDemoProperty(id: string): PropertyWithMedia | undefined {
  return DEMO_MODE_ENABLED ? DEMO_PROPERTIES.find((property) => property.id === id) : undefined;
}

export function getDemoRoommate(id: string) {
  return DEMO_MODE_ENABLED ? DEMO_ROOMMATES.find((candidate) => candidate.userId === id) : undefined;
}

function matchesDemoFilters(property: PropertyWithMedia, filters: PropertyFilters): boolean {
  const normalized = normalizeFilters(filters);
  const search = normalized.query.toLocaleLowerCase();
  const haystack = [
    property.title,
    property.description,
    property.locality,
    property.city,
    property.address_line,
  ].filter(Boolean).join(' ').toLocaleLowerCase();
  const min = parseFilterBudget(normalized.minTotalText);
  const max = parseFilterBudget(normalized.maxTotalText);
  const availableBy = normalized.availableBy ??
    (normalized.availableNow ? new Date().toISOString().slice(0, 10) : null);
  return (
    (!search || haystack.includes(search)) &&
    (!normalized.city || property.city.toLocaleLowerCase().includes(normalized.city.toLocaleLowerCase())) &&
    (!normalized.locality || (property.locality ?? '').toLocaleLowerCase().includes(normalized.locality.toLocaleLowerCase())) &&
    (min == null || property.monthly_known_total >= min) &&
    (max == null || property.monthly_known_total <= max) &&
    (normalized.categories.length === 0 || normalized.categories.includes(property.category)) &&
    (normalized.listingTypes.length === 0 || normalized.listingTypes.includes(property.listing_type)) &&
    (normalized.furnishings.length === 0 || normalized.furnishings.includes(property.furnishing ?? '')) &&
    (normalized.occupancyTypes.length === 0 || normalized.occupancyTypes.includes(property.occupancy_type ?? '')) &&
    (normalized.amenityCodes.length === 0 ||
      normalized.amenityCodes.every((code) => property.amenity_codes.includes(code))) &&
    (normalized.bedroomsMin == null || (property.bedrooms ?? 0) >= normalized.bedroomsMin) &&
    (normalized.bathroomsMin == null || (property.bathrooms ?? 0) >= normalized.bathroomsMin) &&
    (!availableBy || property.available_from == null || property.available_from <= availableBy) &&
    (!normalized.studentsOnly || property.student_friendly) &&
    (!normalized.petFriendlyOnly || ['allowed', 'on_request'].includes(property.pet_policy ?? ''))
  );
}

function sortDemoProperties(properties: PropertyWithMedia[], sort: PropertySortKey, query: string) {
  if (sort === 'recommended' || sort === 'relevance') {
    return rankProperties(properties, { query });
  }
  return [...properties].sort((a, b) => {
    if (sort === 'lowest_total') return a.monthly_known_total - b.monthly_known_total;
    if (sort === 'highest_total') return b.monthly_known_total - a.monthly_known_total;
    if (sort === 'recently_updated') return b.updated_at.localeCompare(a.updated_at);
    return String(b.published_at ?? '').localeCompare(String(a.published_at ?? ''));
  });
}

/**
 * Adds read-only sample listings to the same query result as Supabase records.
 * Filtering and sorting use the marketplace's current filter model; demo IDs
 * are reserved and filtered from the server result to prevent duplicates.
 */
export function mergeDemoProperties<T extends {
  items: PropertyWithMedia[];
  total: number;
  hasMore: boolean;
  page: number;
}>(
  realPage: T,
  filters: PropertyFilters,
  sort: PropertySortKey,
): T {
  if (!DEMO_MODE_ENABLED || realPage.page !== 0) return realPage;
  const realItems = realPage.items.filter((item) => !isDemoPropertyId(item.id));
  const realIds = new Set(realItems.map((item) => item.id));
  const demos = sortDemoProperties(
    DEMO_PROPERTIES.filter((property) => matchesDemoFilters(property, filters))
      .filter((property) => !realIds.has(property.id)),
    sort,
    filters.query,
  );
  const items = [...realItems, ...demos];
  if (sort === 'recommended' || sort === 'relevance') {
    items.splice(0, items.length, ...rankProperties(items, { query: filters.query }));
  } else {
    items.sort((a, b) => {
      if (sort === 'lowest_total') return a.monthly_known_total - b.monthly_known_total;
      if (sort === 'highest_total') return b.monthly_known_total - a.monthly_known_total;
      if (sort === 'recently_updated') return b.updated_at.localeCompare(a.updated_at);
      return String(b.published_at ?? '').localeCompare(String(a.published_at ?? ''));
    });
  }
  return {
    ...realPage,
    items,
    total: realPage.total + demos.length,
    hasMore: realPage.hasMore,
  };
}

export { DEMO_GROUPS, getDemoGroup } from './demoGroups';
export { DEMO_BADGE, DEMO_MODE_ENABLED } from './demoConfig';
export { DEMO_PROPERTIES } from './demoProperties';
export { DEMO_ROOMMATES, DEMO_VIEWER_INPUTS } from './demoRoommates';
