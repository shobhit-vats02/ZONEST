/// <reference types="jest" />
import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { ThemeProvider } from '@/theme/ThemeContext';
import type { PropertyWithMedia } from '@/features/properties/propertyTypes';

import { PropertyCard } from '../PropertyCard';

async function renderWithTheme(ui: ReactNode) {
  return render(<ThemeProvider>{ui}</ThemeProvider>);
}

function property(overrides: Partial<PropertyWithMedia> = {}): PropertyWithMedia {
  return {
    id: 'p1',
    owner_id: 'owner-1',
    owner_display_name: 'Test Owner',
    owner_avatar_url: null,
    title: 'Sunny 2BHK near campus',
    description: 'Bright',
    category: 'flat',
    listing_type: 'entire_property',
    status: 'published',
    address_line: '12 University Road',
    locality: 'Waghodia Road',
    city: 'Vadodara',
    state: 'Gujarat',
    postal_code: '390019',
    latitude: null,
    longitude: null,
    bedrooms: 2,
    bathrooms: 2,
    balconies: 1,
    available_rooms: null,
    total_occupancy: null,
    current_occupants: null,
    furnishing: 'semi_furnished',
    floor_number: null,
    total_floors: null,
    parking_available: false,
    lift_available: false,
    rent_monthly: 8500,
    deposit_amount: null,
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
    min_rental_months: null,
    max_rental_months: null,
    available_from: null,
    rent_negotiable: false,
    deposit_negotiable: false,
    payment_frequency: 'monthly',
    utilities_note: null,
    occupancy_type: null,
    student_friendly: false,
    working_professionals_friendly: false,
    family_friendly: false,
    pet_policy: null,
    smoking_policy: null,
    guest_policy: null,
    cooking_allowed: null,
    published_at: null,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
    cover_image_url: null,
    image_count: 0,
    amenity_codes: [],
    amenity_labels: [],
    ...overrides,
  };
}

describe('PropertyCard', () => {
  it('shows the known monthly total (never rent-only when extras exist) and taps through', async () => {
    const onPress = jest.fn();
    await renderWithTheme(<PropertyCard property={property()} onPress={onPress} />);
    expect(screen.getByText('Sunny 2BHK near campus')).toBeTruthy();
    expect(screen.getByText('₹9,000 / month')).toBeTruthy();
    expect(screen.getByText(/incl\. ₹500 charges/)).toBeTruthy();
    fireEvent.press(screen.getByLabelText(/Sunny 2BHK/));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('discloses a declared intermediary charge instead of a blanket broker-free claim', async () => {
    await renderWithTheme(<PropertyCard property={property({ brokerage_amount: 6000 })} onPress={jest.fn()} />);
    expect(screen.getByText('Intermediary charge declared')).toBeTruthy();
  });

  it('compare pill toggles without triggering card press', async () => {
    const onPress = jest.fn();
    const onToggleCompare = jest.fn();
    await renderWithTheme(
      <PropertyCard property={property()} onPress={onPress} onToggleCompare={onToggleCompare} />,
    );
    fireEvent.press(screen.getByLabelText(/Add Sunny 2BHK near campus to compare/));
    expect(onToggleCompare).toHaveBeenCalledTimes(1);
    expect(onPress).not.toHaveBeenCalled();
  });
});
