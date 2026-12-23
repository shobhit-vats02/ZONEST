// Option sets for the marketplace. Keys persist in the database —
// extend additively, never rename.

export const PROPERTY_CATEGORIES = [
  { key: 'flat', label: 'Flat' },
  { key: 'apartment', label: 'Apartment' },
  { key: 'independent_house', label: 'Independent house' },
  { key: 'villa', label: 'Villa' },
  { key: 'studio', label: 'Studio apartment' },
  { key: 'paying_guest', label: 'Paying guest (PG)' },
  { key: 'private_room', label: 'Private room' },
  { key: 'shared_room', label: 'Shared room' },
  { key: 'student_accommodation', label: 'Student accommodation' },
] as const;

export const LISTING_TYPES = [
  { key: 'entire_property', label: 'Entire property' },
  { key: 'private_room', label: 'Private room' },
  { key: 'shared_room', label: 'Shared room' },
  { key: 'flexible', label: 'Flexible' },
] as const;

export const FURNISHING_OPTIONS = [
  { key: 'unfurnished', label: 'Unfurnished' },
  { key: 'semi_furnished', label: 'Semi-furnished' },
  { key: 'fully_furnished', label: 'Fully furnished' },
] as const;

export const PROPERTY_STATUS_LABELS: Record<string, string> = {
  draft: 'Draft',
  published: 'Published',
  paused: 'Paused',
  rented: 'Rented',
  unavailable: 'Unavailable',
  archived: 'Archived',
};

export const OCCUPANCY_TYPES = [
  { key: 'single', label: 'Single occupancy' },
  { key: 'shared', label: 'Shared occupancy' },
  { key: 'entire_property', label: 'Entire property' },
  { key: 'flexible', label: 'Flexible' },
] as const;

export const PET_POLICIES = [
  { key: 'allowed', label: 'Pets allowed' },
  { key: 'on_request', label: 'Pets on request' },
  { key: 'not_allowed', label: 'No pets' },
  { key: 'unknown', label: 'Ask owner' },
] as const;

export const SMOKING_POLICIES = [
  { key: 'allowed', label: 'Smoking allowed' },
  { key: 'outdoor_only', label: 'Outdoor only' },
  { key: 'not_allowed', label: 'No smoking' },
  { key: 'unknown', label: 'Ask owner' },
] as const;

export const GUEST_POLICIES = [
  { key: 'allowed', label: 'Guests allowed' },
  { key: 'on_request', label: 'Guests on request' },
  { key: 'not_allowed', label: 'No guests' },
  { key: 'unknown', label: 'Ask owner' },
] as const;

export const ELECTRICITY_BILLING_OPTIONS = [
  { key: 'actual_usage', label: 'Actual usage (separate meter/bill)' },
  { key: 'fixed_amount', label: 'Fixed amount alongside rent' },
  { key: 'owner_arrangement', label: 'Arranged by owner' },
  { key: 'included_in_rent', label: 'Included in rent' },
  { key: 'unknown', label: 'Ask owner' },
] as const;

export const PAYMENT_FREQUENCY_OPTIONS = [
  { key: 'monthly', label: 'Monthly' },
  { key: 'quarterly', label: 'Quarterly' },
  { key: 'half_yearly', label: 'Half-yearly' },
  { key: 'yearly', label: 'Yearly' },
] as const;

export const IMAGE_CATEGORIES = [
  { key: 'exterior', label: 'Exterior' },
  { key: 'living_room', label: 'Living room' },
  { key: 'bedroom', label: 'Bedroom' },
  { key: 'bathroom', label: 'Bathroom' },
  { key: 'kitchen', label: 'Kitchen' },
  { key: 'floor_plan', label: 'Floor plan' },
  { key: 'other', label: 'Other' },
] as const;

export const REPORT_CATEGORIES = [
  { key: 'fake_listing', label: 'Fake listing' },
  { key: 'incorrect_pricing', label: 'Incorrect pricing' },
  { key: 'misleading_photos', label: 'Misleading photographs' },
  { key: 'incorrect_availability', label: 'Incorrect availability' },
  { key: 'duplicate_listing', label: 'Duplicate listing' },
  { key: 'suspicious_behaviour', label: 'Suspicious owner behaviour' },
  { key: 'other', label: 'Something else' },
] as const;

export type PropertySortKey =
  | 'recommended'
  | 'relevance'
  | 'lowest_total'
  | 'highest_total'
  | 'newest_listed'
  | 'recently_updated';

export const PROPERTY_SORT_OPTIONS: { key: PropertySortKey; label: string }[] = [
  { key: 'recommended', label: 'Recommended' },
  { key: 'relevance', label: 'Relevance' },
  { key: 'lowest_total', label: 'Lowest total cost' },
  { key: 'highest_total', label: 'Highest total cost' },
  { key: 'newest_listed', label: 'Recently listed' },
  { key: 'recently_updated', label: 'Recently updated' },
];

/** Owner-side enquiry transitions (mirrored by the DB trigger guard). */
export const OWNER_ENQUIRY_TRANSITIONS: Record<string, string[]> = {
  new: ['viewed', 'responded', 'interested', 'closed'],
  viewed: ['responded', 'interested', 'closed'],
  responded: ['interested', 'closed'],
  interested: ['responded', 'closed'],
  closed: [],
};

export const ENQUIRY_STATUS_LABELS: Record<string, string> = {
  new: 'New',
  viewed: 'Viewed by owner',
  responded: 'Owner responded',
  interested: 'Interested',
  closed: 'Closed',
};

export const VISIT_STATUS_LABELS: Record<string, string> = {
  requested: 'Requested',
  confirmed: 'Confirmed',
  rescheduled: 'Rescheduled',
  cancelled: 'Cancelled',
  completed: 'Completed',
  declined: 'Declined by owner',
};

export function categoryLabel(key: string | null | undefined): string {
  if (!key) return '—';
  return PROPERTY_CATEGORIES.find((c) => c.key === key)?.label ?? key;
}

export function listingTypeLabel(key: string | null | undefined): string {
  if (!key) return '—';
  return LISTING_TYPES.find((c) => c.key === key)?.label ?? key;
}

export function furnishingLabel(key: string | null | undefined): string {
  if (!key) return 'Furnishing not stated';
  return FURNISHING_OPTIONS.find((c) => c.key === key)?.label ?? key;
}

export function policyLabel(
  options: readonly { key: string; label: string }[],
  key: string | null | undefined,
): string {
  if (!key) return 'Ask owner';
  return options.find((o) => o.key === key)?.label ?? key;
}
