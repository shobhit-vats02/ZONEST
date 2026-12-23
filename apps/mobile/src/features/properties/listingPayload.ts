import type { ListingFormValues, PropertyStatus } from './propertyTypes';

export interface OwnerSnapshot {
  displayName: string | null;
  avatarUrl: string | null;
}

function parseMoneyOrNull(text: string): number | null {
  const trimmed = text.trim().replace(/,/g, '');
  if (trimmed === '') return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

function parseIntOrNull(text: string): number | null {
  const trimmed = text.trim();
  if (trimmed === '') return null;
  const parsed = Number.parseInt(trimmed, 10);
  return Number.isFinite(parsed) ? parsed : null;
}

function textOrNull(text: string): string | null {
  const trimmed = text.trim();
  return trimmed === '' ? null : trimmed;
}

export interface PropertyPayload {
  owner_display_name: string | null;
  owner_avatar_url: string | null;
  title: string;
  description: string | null;
  category: string;
  listing_type: string;
  status: PropertyStatus;
  address_line: string | null;
  locality: string | null;
  city: string;
  state: string | null;
  postal_code: string | null;
  latitude: number | null;
  longitude: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
  balconies: number | null;
  available_rooms: number | null;
  total_occupancy: number | null;
  current_occupants: number | null;
  furnishing: string;
  floor_number: number | null;
  total_floors: number | null;
  parking_available: boolean;
  lift_available: boolean;
  rent_monthly: number;
  deposit_amount: number | null;
  maintenance_monthly: number | null;
  electricity_monthly: number | null;
  electricity_billing: string;
  water_monthly: number | null;
  internet_monthly: number | null;
  other_recurring_monthly: number | null;
  one_time_charges: number | null;
  other_charges_note: string | null;
  brokerage_amount: number | null;
  min_rental_months: number | null;
  max_rental_months: number | null;
  available_from: string | null;
  rent_negotiable: boolean;
  deposit_negotiable: boolean;
  payment_frequency: string;
  utilities_note: string | null;
  occupancy_type: string;
  student_friendly: boolean;
  working_professionals_friendly: boolean;
  family_friendly: boolean;
  pet_policy: string;
  smoking_policy: string;
  guest_policy: string;
  cooking_allowed: boolean;
  published_at: string | null;
}

/**
 * Maps wizard form text fields to a DB payload. Invalid numeric text
 * becomes null here — the step validators (`propertyValidation`) are
 * what surface those errors to the owner before save/publish.
 */
export function buildPropertyPayload(
  values: ListingFormValues,
  owner: OwnerSnapshot,
  status: PropertyStatus,
  publishedAt: string | null,
): PropertyPayload {
  return {
    owner_display_name: owner.displayName,
    owner_avatar_url: owner.avatarUrl,
    title: values.title.trim(),
    description: textOrNull(values.description),
    category: values.category,
    listing_type: values.listingType,
    status,
    address_line: textOrNull(values.addressLine),
    locality: textOrNull(values.locality),
    city: values.city.trim(),
    state: textOrNull(values.state),
    postal_code: textOrNull(values.postalCode),
    latitude: parseMoneyOrNull(values.latitudeText),
    longitude: parseMoneyOrNull(values.longitudeText),
    bedrooms: parseIntOrNull(values.bedroomsText),
    bathrooms: parseIntOrNull(values.bathroomsText),
    balconies: parseIntOrNull(values.balconiesText),
    available_rooms: parseIntOrNull(values.availableRoomsText),
    total_occupancy: parseIntOrNull(values.totalOccupancyText),
    current_occupants: parseIntOrNull(values.currentOccupantsText),
    furnishing: values.furnishing,
    floor_number: parseIntOrNull(values.floorText),
    total_floors: parseIntOrNull(values.totalFloorsText),
    parking_available: values.parkingAvailable,
    lift_available: values.liftAvailable,
    rent_monthly: parseMoneyOrNull(values.rentText) ?? 0,
    deposit_amount: parseMoneyOrNull(values.depositText),
    maintenance_monthly: parseMoneyOrNull(values.maintenanceText),
    electricity_monthly: parseMoneyOrNull(values.electricityText),
    electricity_billing: values.electricityBilling,
    water_monthly: parseMoneyOrNull(values.waterText),
    internet_monthly: parseMoneyOrNull(values.internetText),
    other_recurring_monthly: parseMoneyOrNull(values.otherRecurringText),
    one_time_charges: parseMoneyOrNull(values.oneTimeText),
    other_charges_note: textOrNull(values.otherChargesNote),
    brokerage_amount: parseMoneyOrNull(values.brokerageText),
    min_rental_months: parseIntOrNull(values.minDurationText),
    max_rental_months: parseIntOrNull(values.maxDurationText),
    available_from: textOrNull(values.availableFrom),
    rent_negotiable: values.rentNegotiable,
    deposit_negotiable: values.depositNegotiable,
    payment_frequency: values.paymentFrequency,
    utilities_note: textOrNull(values.utilitiesNote),
    occupancy_type: values.occupancyType,
    student_friendly: values.studentFriendly,
    working_professionals_friendly: values.workingProfessionalsFriendly,
    family_friendly: values.familyFriendly,
    pet_policy: values.petPolicy,
    smoking_policy: values.smokingPolicy,
    guest_policy: values.guestPolicy,
    cooking_allowed: values.cookingAllowed,
    published_at: publishedAt,
  };
}

export function payloadForInsert(
  values: ListingFormValues,
  ownerId: string,
  owner: OwnerSnapshot,
  status: PropertyStatus,
  publishedAt: string | null,
): PropertyPayload & { owner_id: string } {
  return {
    ...buildPropertyPayload(values, owner, status, publishedAt),
    owner_id: ownerId,
  };
}

/** Update payload never reassigns ownership. */
export function payloadForUpdate(
  values: ListingFormValues,
  owner: OwnerSnapshot,
  status: PropertyStatus,
  publishedAt: string | null,
): PropertyPayload {
  return buildPropertyPayload(values, owner, status, publishedAt);
}
