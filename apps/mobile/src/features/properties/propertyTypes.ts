// Row types mirroring supabase/migrations/20261222000000_phase2_marketplace.sql
// exactly. Keep in sync with the SQL; Phase 3+ adds its own tables.

export type PropertyStatus =
  | 'draft'
  | 'published'
  | 'paused'
  | 'rented'
  | 'unavailable'
  | 'archived';

export type FurnishingStatus = 'unfurnished' | 'semi_furnished' | 'fully_furnished';

export interface Property {
  id: string;
  /** Client-only source marker; never persisted to the properties table. */
  isDemo?: true;
  owner_id: string;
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
  furnishing: FurnishingStatus | null;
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
  monthly_known_total: number;
  min_rental_months: number | null;
  max_rental_months: number | null;
  available_from: string | null;
  rent_negotiable: boolean;
  deposit_negotiable: boolean;
  payment_frequency: string;
  utilities_note: string | null;
  occupancy_type: string | null;
  student_friendly: boolean;
  working_professionals_friendly: boolean;
  family_friendly: boolean;
  pet_policy: string | null;
  smoking_policy: string | null;
  guest_policy: string | null;
  cooking_allowed: boolean | null;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

/** Property row assembled for display: cover + amenities resolved server-side. */
export interface PropertyWithMedia extends Property {
  cover_image_url: string | null;
  image_count: number;
  amenity_codes: string[];
  amenity_labels: string[];
}

export interface Amenity {
  id: string;
  code: string;
  label: string;
  icon_key: string;
  sort_order: number;
  is_active: boolean;
}

export interface PropertyImage {
  id: string;
  property_id: string;
  storage_path: string;
  category: string;
  sort_order: number;
  is_cover: boolean;
  created_at: string;
}

export type EnquiryStatus = 'new' | 'viewed' | 'responded' | 'interested' | 'closed';

export interface PropertyEnquiry {
  id: string;
  property_id: string;
  tenant_id: string;
  owner_id: string;
  message: string;
  status: EnquiryStatus;
  created_at: string;
  updated_at: string;
}

export type VisitStatus =
  | 'requested'
  | 'confirmed'
  | 'rescheduled'
  | 'cancelled'
  | 'completed'
  | 'declined';

export interface PropertyVisit {
  id: string;
  property_id: string;
  tenant_id: string;
  owner_id: string;
  slot_id: string | null;
  requested_date: string;
  start_time: string;
  end_time: string;
  message: string | null;
  owner_note: string | null;
  status: VisitStatus;
  created_at: string;
  updated_at: string;
}

export interface AvailabilitySlot {
  id: string;
  owner_id: string;
  property_id: string;
  slot_date: string;
  start_time: string;
  end_time: string;
  is_available: boolean;
  note: string | null;
  created_at: string;
}

export interface ListingReport {
  id: string;
  reporter_id: string;
  property_id: string;
  owner_id: string;
  category: string;
  description: string | null;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface PropertyStatusHistory {
  id: string;
  property_id: string;
  changed_by: string | null;
  old_status: string | null;
  new_status: string;
  created_at: string;
}

/** Enquiry/visit rows joined with the property summary for list screens. */
export interface EnquiryWithProperty extends PropertyEnquiry {
  property_title: string;
  property_city: string | null;
  property_locality: string | null;
  monthly_known_total: number;
  cover_image_url: string | null;
}

export interface VisitWithProperty extends PropertyVisit {
  property_title: string;
  property_city: string | null;
  property_locality: string | null;
  monthly_known_total: number;
  cover_image_url: string | null;
}

// --- Owner listing wizard form/draft shapes ----------------------------------

export type ImageCategory =
  | 'exterior'
  | 'living_room'
  | 'bedroom'
  | 'bathroom'
  | 'kitchen'
  | 'floor_plan'
  | 'other';

export interface DraftImage {
  /** Local picked file URI (not yet uploaded) — mutually exclusive with storagePath. */
  localUri: string | null;
  /** Supabase Storage path for already-uploaded images. */
  storagePath: string | null;
  /** Public URL for already-uploaded images (display only). */
  remoteUrl: string | null;
  category: ImageCategory;
  isCover: boolean;
}

export interface ListingFormValues {
  title: string;
  description: string;
  category: string;
  listingType: string;
  addressLine: string;
  locality: string;
  city: string;
  state: string;
  postalCode: string;
  latitudeText: string;
  longitudeText: string;
  bedroomsText: string;
  bathroomsText: string;
  balconiesText: string;
  availableRoomsText: string;
  totalOccupancyText: string;
  currentOccupantsText: string;
  furnishing: string;
  floorText: string;
  totalFloorsText: string;
  parkingAvailable: boolean;
  liftAvailable: boolean;
  rentText: string;
  depositText: string;
  maintenanceText: string;
  electricityText: string;
  electricityBilling: string;
  waterText: string;
  internetText: string;
  otherRecurringText: string;
  oneTimeText: string;
  otherChargesNote: string;
  brokerageText: string;
  minDurationText: string;
  maxDurationText: string;
  rentNegotiable: boolean;
  depositNegotiable: boolean;
  paymentFrequency: string;
  availableFrom: string;
  utilitiesNote: string;
  occupancyType: string;
  studentFriendly: boolean;
  workingProfessionalsFriendly: boolean;
  familyFriendly: boolean;
  petPolicy: string;
  smokingPolicy: string;
  guestPolicy: string;
  cookingAllowed: boolean;
}
