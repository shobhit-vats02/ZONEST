// Filter state + normalisation for property discovery. The search
// service translates this into server-side PostgREST filters — the app
// never downloads the whole catalogue to filter on-device.

export interface PropertyFilters {
  query: string;
  city: string;
  locality: string;
  minTotalText: string;
  maxTotalText: string;
  categories: string[];
  listingTypes: string[];
  furnishings: string[];
  occupancyTypes: string[];
  amenityCodes: string[];
  bedroomsMin: number | null;
  bathroomsMin: number | null;
  availableNow: boolean;
  availableBy: string | null;
  studentsOnly: boolean;
  petFriendlyOnly: boolean;
}

export function createDefaultFilters(): PropertyFilters {
  return {
    query: '',
    city: '',
    locality: '',
    minTotalText: '',
    maxTotalText: '',
    categories: [],
    listingTypes: [],
    furnishings: [],
    occupancyTypes: [],
    amenityCodes: [],
    bedroomsMin: null,
    bathroomsMin: null,
    availableNow: false,
    availableBy: null,
    studentsOnly: false,
    petFriendlyOnly: false,
  };
}

export function parseFilterBudget(text: string): number | null {
  const trimmed = text.trim().replace(/,/g, '');
  if (trimmed === '') return null;
  const parsed = Number.parseInt(trimmed, 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

/** Trims, de-duplicates and swaps an inverted budget range. Pure. */
export function normalizeFilters(filters: PropertyFilters): PropertyFilters {
  let min = parseFilterBudget(filters.minTotalText);
  let max = parseFilterBudget(filters.maxTotalText);
  if (min != null && max != null && min > max) {
    [min, max] = [max, min];
  }
  const dedupe = (values: string[]) => [...new Set(values.map((v) => v.trim()).filter(Boolean))];
  return {
    ...filters,
    query: filters.query.trim(),
    city: filters.city.trim(),
    locality: filters.locality.trim(),
    minTotalText: min != null ? String(min) : '',
    maxTotalText: max != null ? String(max) : '',
    categories: dedupe(filters.categories),
    listingTypes: dedupe(filters.listingTypes),
    furnishings: dedupe(filters.furnishings),
    occupancyTypes: dedupe(filters.occupancyTypes),
    amenityCodes: dedupe(filters.amenityCodes),
  };
}

export function countActiveFilters(
  filters: PropertyFilters,
  options?: { includeQuery?: boolean },
): number {
  const normalized = normalizeFilters(filters);
  let count = 0;
  if (options?.includeQuery && normalized.query !== '') count += 1;
  if (normalized.city !== '') count += 1;
  if (normalized.locality !== '') count += 1;
  if (normalized.minTotalText !== '' || normalized.maxTotalText !== '') count += 1;
  count += normalized.categories.length > 0 ? 1 : 0;
  count += normalized.listingTypes.length > 0 ? 1 : 0;
  count += normalized.furnishings.length > 0 ? 1 : 0;
  count += normalized.occupancyTypes.length > 0 ? 1 : 0;
  count += normalized.amenityCodes.length;
  if (normalized.bedroomsMin != null) count += 1;
  if (normalized.bathroomsMin != null) count += 1;
  if (normalized.availableNow) count += 1;
  if (normalized.availableBy) count += 1;
  if (normalized.studentsOnly) count += 1;
  if (normalized.petFriendlyOnly) count += 1;
  return count;
}

export function toggleFilterValue(values: string[], value: string): string[] {
  return values.includes(value)
    ? values.filter((item) => item !== value)
    : [...values, value];
}

/** Strips characters that would break PostgREST `or()` filter syntax. */
export function sanitizeSearchText(text: string): string {
  return text.replace(/[%(),]/g, ' ').replace(/\s+/g, ' ').trim();
}
