/// <reference types="jest" />
import {
  formatINR,
  formatMonthlyCost,
  getAdditionalRecurringTotal,
  getKnownMonthlyTotal,
  getRecurringCostLines,
  hasBrokerageCharge,
} from '../costBreakdown';
import { buildComparisonRows, formatAvailability } from '../comparison';
import {
  countActiveFilters,
  createDefaultFilters,
  normalizeFilters,
  parseFilterBudget,
  sanitizeSearchText,
} from '../propertyFilters';
import { buildPropertyPayload } from '../listingPayload';
import type { ListingFormValues, PropertyWithMedia } from '../propertyTypes';
import { rankProperties, scorePropertyForRanking } from '../ranking';
import {
  formatTimeLabel,
  timesOverlap,
  validateVisitWindow,
} from '../visitUtils';
import { MAX_COMPARE_ITEMS, useCompareStore } from '../compareStore';
import {
  validateListingForDraft,
  validateListingForPublish,
  validateListingStep,
} from '@/lib/propertyValidation';

function costSource(overrides: Partial<Parameters<typeof getKnownMonthlyTotal>[0]> = {}) {
  return {
    rent_monthly: 8500,
    maintenance_monthly: null,
    electricity_monthly: null,
    water_monthly: null,
    internet_monthly: null,
    other_recurring_monthly: null,
    deposit_amount: null,
    one_time_charges: null,
    brokerage_amount: null,
    ...overrides,
  };
}

describe('cost transparency maths', () => {
  it('known total = rent + every declared recurring charge', () => {
    expect(
      getKnownMonthlyTotal(costSource({ maintenance_monthly: 500, electricity_monthly: 800, internet_monthly: 499 })),
    ).toBe(10299);
    expect(getKnownMonthlyTotal(costSource())).toBe(8500);
  });

  it('additional recurring total excludes base rent', () => {
    expect(getAdditionalRecurringTotal(costSource({ water_monthly: 300 }))).toBe(300);
  });

  it('cost lines skip undeclared charges but always show rent', () => {
    const lines = getRecurringCostLines(costSource({ internet_monthly: 499 }));
    expect(lines.map((l) => l.key)).toEqual(['rent', 'internet']);
  });

  it('brokerage flag only when amount > 0', () => {
    expect(hasBrokerageCharge(costSource({ brokerage_amount: 5000 }))).toBe(true);
    expect(hasBrokerageCharge(costSource({ brokerage_amount: 0 }))).toBe(false);
    expect(hasBrokerageCharge(costSource())).toBe(false);
  });

  it('formats INR with Indian grouping', () => {
    expect(formatINR(100000)).toBe('₹1,00,000');
    expect(formatMonthlyCost(8500)).toBe('₹8,500 / month');
    expect(formatINR(null)).toBe('—');
  });
});

describe('discovery filters', () => {
  it('swaps an inverted budget range instead of returning nothing', () => {
    const normalized = normalizeFilters({ ...createDefaultFilters(), minTotalText: '20000', maxTotalText: '5000' });
    expect(normalized.minTotalText).toBe('5000');
    expect(normalized.maxTotalText).toBe('20000');
  });

  it('parses budget text tolerantly', () => {
    expect(parseFilterBudget('8,500')).toBe(8500);
    expect(parseFilterBudget('')).toBeNull();
    expect(parseFilterBudget('abc')).toBeNull();
  });

  it('counts active filters (query excluded)', () => {
    expect(countActiveFilters(createDefaultFilters())).toBe(0);
    expect(countActiveFilters({ ...createDefaultFilters(), query: 'vadodara' })).toBe(0);
    expect(
      countActiveFilters({ ...createDefaultFilters(), city: 'Vadodara', studentsOnly: true, categories: ['flat'] }),
    ).toBe(3);
  });

  it('sanitises search text for PostgREST or() syntax', () => {
    expect(sanitizeSearchText('a%b,c(d)')).toBe('a b c d');
    expect(sanitizeSearchText('  waghodia   road ')).toBe('waghodia road');
  });
});

function rankable(overrides: Record<string, unknown> = {}) {
  return {
    id: 'p1',
    title: 'Sunny flat',
    description: null,
    locality: null,
    city: 'Vadodara',
    bedrooms: null,
    bathrooms: null,
    cover_image_url: null,
    image_count: 0,
    monthly_known_total: 10000,
    published_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('deterministic ranking', () => {
  const now = new Date('2026-01-10T00:00:00.000Z');

  it('rewards cover photo, many photos, long description and recency', () => {
    const bare = rankable({ id: 'bare' });
    const rich = rankable({
      id: 'rich',
      cover_image_url: 'https://example.com/x.jpg',
      image_count: 5,
      description: 'x'.repeat(150),
      locality: 'Waghodia Road',
      bedrooms: 2,
      bathrooms: 2,
      published_at: '2026-01-09T00:00:00.000Z',
    });
    expect(scorePropertyForRanking(rich, { now })).toBeGreaterThan(scorePropertyForRanking(bare, { now }));
    const ranked = rankProperties([bare, rich], { now });
    expect(ranked[0]?.id).toBe('rich');
  });

  it('budget fit and title query match boost rank', () => {
    const over = rankable({ id: 'over', monthly_known_total: 50000 });
    const fit = rankable({ id: 'fit', monthly_known_total: 8000, title: 'Budget studio' });
    const ranked = rankProperties([over, fit], { now, maxTotal: 10000, query: 'budget' });
    expect(ranked[0]?.id).toBe('fit');
  });

  it('is deterministic with id tie-break', () => {
    const a = rankable({ id: 'aaa' });
    const b = rankable({ id: 'bbb' });
    const first = rankProperties([b, a], { now }).map((p) => p.id);
    const second = rankProperties([b, a], { now }).map((p) => p.id);
    expect(first).toEqual(second);
    expect(first).toEqual(['aaa', 'bbb']);
  });
});

function fullProperty(overrides: Partial<PropertyWithMedia> = {}): PropertyWithMedia {
  return {
    id: 'p1',
    owner_id: 'owner-1',
    owner_display_name: 'Test Owner',
    owner_avatar_url: null,
    title: 'Sunny 2BHK',
    description: 'A bright home near campus.',
    category: 'flat',
    listing_type: 'entire_property',
    status: 'published',
    address_line: '1 Test Street',
    locality: 'Waghodia Road',
    city: 'Vadodara',
    state: 'Gujarat',
    postal_code: '390019',
    latitude: 22.3,
    longitude: 73.2,
    bedrooms: 2,
    bathrooms: 2,
    balconies: 1,
    available_rooms: null,
    total_occupancy: null,
    current_occupants: null,
    furnishing: 'semi_furnished',
    floor_number: 3,
    total_floors: 5,
    parking_available: true,
    lift_available: true,
    rent_monthly: 8500,
    deposit_amount: 17000,
    maintenance_monthly: 500,
    electricity_monthly: null,
    electricity_billing: 'actual_usage',
    water_monthly: null,
    internet_monthly: null,
    other_recurring_monthly: null,
    one_time_charges: null,
    other_charges_note: null,
    brokerage_amount: null,
    monthly_known_total: 9000,
    min_rental_months: 6,
    max_rental_months: 12,
    available_from: null,
    rent_negotiable: false,
    deposit_negotiable: false,
    payment_frequency: 'monthly',
    utilities_note: null,
    occupancy_type: 'single',
    student_friendly: true,
    working_professionals_friendly: false,
    family_friendly: false,
    pet_policy: 'not_allowed',
    smoking_policy: 'outdoor_only',
    guest_policy: 'on_request',
    cooking_allowed: true,
    published_at: '2026-01-01T00:00:00.000Z',
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
    cover_image_url: null,
    image_count: 0,
    amenity_codes: [],
    amenity_labels: [],
    ...overrides,
  };
}

describe('comparison + availability labels', () => {
  it('marks rows that differ and never invents a winner', () => {
    const rows = buildComparisonRows([
      fullProperty(),
      fullProperty({ id: 'p2', rent_monthly: 12000, monthly_known_total: 12000, deposit_amount: null }),
    ]);
    const total = rows.find((r) => r.key === 'total');
    const type = rows.find((r) => r.key === 'type');
    expect(total?.differs).toBe(true);
    expect(total?.values).toEqual(['₹9,000 / month', '₹12,000 / month']);
    expect(type?.differs).toBe(false);
  });

  it('formats availability honestly', () => {
    expect(formatAvailability(fullProperty({ available_from: null }), '2026-06-01')).toBe('Available now');
    expect(formatAvailability(fullProperty({ available_from: '2026-05-01' }), '2026-06-01')).toBe('Available now');
    expect(formatAvailability(fullProperty({ available_from: '2026-07-15' }), '2026-06-01')).toContain('15 Jul 2026');
  });
});

describe('visit windows', () => {
  it('half-open overlap: back-to-back visits do not conflict', () => {
    expect(timesOverlap('10:00', '11:00', '11:00', '12:00')).toBe(false);
    expect(timesOverlap('10:00', '11:00', '10:30', '11:30')).toBe(true);
    expect(timesOverlap('10:00', '11:00', '09:00', '10:00')).toBe(false);
  });

  it('validates past dates and inverted times', () => {
    expect(validateVisitWindow({ date: '2026-01-01', startTime: '10:00', endTime: '11:00' }, '2026-06-01')).toMatch(/past/);
    expect(validateVisitWindow({ date: '2026-06-02', startTime: '11:00', endTime: '11:00' }, '2026-06-01')).toMatch(/after/);
    expect(validateVisitWindow({ date: '2026-06-02', startTime: '10:00', endTime: '11:00' }, '2026-06-01')).toBeNull();
  });

  it('formats 12-hour labels', () => {
    expect(formatTimeLabel('14:30:00')).toBe('2:30 PM');
    expect(formatTimeLabel('00:05')).toBe('12:05 AM');
    expect(formatTimeLabel(null)).toBe('—');
  });
});

function formValues(overrides: Partial<ListingFormValues> = {}): ListingFormValues {
  return {
    title: '',
    description: '',
    category: '',
    listingType: '',
    addressLine: '',
    locality: '',
    city: '',
    state: '',
    postalCode: '',
    latitudeText: '',
    longitudeText: '',
    bedroomsText: '',
    bathroomsText: '',
    balconiesText: '',
    availableRoomsText: '',
    totalOccupancyText: '',
    currentOccupantsText: '',
    furnishing: '',
    floorText: '',
    totalFloorsText: '',
    parkingAvailable: false,
    liftAvailable: false,
    rentText: '',
    depositText: '',
    maintenanceText: '',
    electricityText: '',
    electricityBilling: 'actual_usage',
    waterText: '',
    internetText: '',
    otherRecurringText: '',
    oneTimeText: '',
    otherChargesNote: '',
    brokerageText: '',
    minDurationText: '',
    maxDurationText: '',
    rentNegotiable: false,
    depositNegotiable: false,
    paymentFrequency: 'monthly',
    availableFrom: '',
    utilitiesNote: '',
    occupancyType: '',
    studentFriendly: false,
    workingProfessionalsFriendly: false,
    familyFriendly: false,
    petPolicy: 'unknown',
    smokingPolicy: 'unknown',
    guestPolicy: 'unknown',
    cookingAllowed: true,
    ...overrides,
  };
}

const validForm = () =>
  formValues({
    title: 'Sunny 2BHK near campus',
    description: 'A bright, well-ventilated home five minutes from the university gate.',
    category: 'flat',
    listingType: 'entire_property',
    addressLine: '12 University Road',
    locality: 'Waghodia Road',
    city: 'Vadodara',
    rentText: '8500',
    bedroomsText: '2',
    bathroomsText: '2',
  });

describe('listing validation gates', () => {
  it('step validation catches missing rent and bad money text', () => {
    const errors = validateListingStep(4, formValues({ rentText: '' }));
    expect(errors.rentText).toBeTruthy();
    const badMoney = validateListingStep(4, formValues({ rentText: '8.5k' }));
    expect(badMoney.rentText).toBeTruthy();
  });

  it('draft gate needs only DB-not-null essentials', () => {
    expect(validateListingForDraft(formValues()).length).toBeGreaterThan(0);
    expect(validateListingForDraft(validForm())).toEqual([]);
  });

  it('publish gate additionally needs description, address, locality and a photo', () => {
    expect(validateListingForPublish(validForm(), 0).some((m) => m.includes('photo'))).toBe(true);
    expect(validateListingForPublish(validForm(), 3)).toEqual([]);
    const thin = formValues({ ...validForm(), description: 'short', addressLine: '', locality: '' });
    const problems = validateListingForPublish(thin, 2).join(' ');
    expect(problems).toContain('20 characters');
    expect(problems).toContain('address');
  });
});

describe('listing payload builder', () => {
  it('maps form text to typed payload with nulls for blanks', () => {
    const payload = buildPropertyPayload(
      validForm(),
      { displayName: 'Asha Patel', avatarUrl: null },
      'published',
      '2026-01-01T00:00:00.000Z',
    );
    expect(payload.title).toBe('Sunny 2BHK near campus');
    expect(payload.rent_monthly).toBe(8500);
    expect(payload.maintenance_monthly).toBeNull();
    expect(payload.owner_display_name).toBe('Asha Patel');
    expect(payload.status).toBe('published');
    expect(payload.published_at).toBe('2026-01-01T00:00:00.000Z');
  });
});

describe('compare store', () => {
  beforeEach(() => useCompareStore.getState().clear());

  it('toggles and refuses a fourth home without evicting earlier picks', () => {
    const store = useCompareStore.getState();
    store.toggle('a');
    store.toggle('b');
    store.toggle('c');
    store.toggle('d');
    expect(useCompareStore.getState().ids).toEqual(['a', 'b', 'c']);
    expect(MAX_COMPARE_ITEMS).toBe(3);
    store.toggle('b');
    expect(useCompareStore.getState().ids).toEqual(['a', 'c']);
  });
});
