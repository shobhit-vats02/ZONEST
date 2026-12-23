import { formatINR, formatMonthlyCost, hasBrokerageCharge } from './costBreakdown';
import {
  categoryLabel,
  furnishingLabel,
  listingTypeLabel,
  policyLabel,
  PET_POLICIES,
} from './propertyConstants';
import type { PropertyWithMedia } from './propertyTypes';

export interface ComparisonRow {
  key: string;
  label: string;
  values: string[];
  /** True when the compared properties actually differ on this row. */
  differs: boolean;
}

export function formatAvailability(
  property: Pick<PropertyWithMedia, 'available_from'>,
  todayISO?: string,
): string {
  if (!property.available_from) return 'Available now';
  const today = todayISO ?? new Date().toISOString().slice(0, 10);
  if (property.available_from <= today) return 'Available now';
  const date = new Date(`${property.available_from}T00:00:00`);
  return `Available from ${date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`;
}

export function formatConfigLine(property: PropertyWithMedia): string {
  const parts: string[] = [];
  if (property.bedrooms != null) parts.push(`${property.bedrooms} bed${property.bedrooms === 1 ? '' : 's'}`);
  if (property.bathrooms != null) parts.push(`${property.bathrooms} bath${property.bathrooms === 1 ? '' : 's'}`);
  if (property.furnishing) parts.push(furnishingLabel(property.furnishing));
  return parts.length > 0 ? parts.join(' · ') : 'Configuration not stated';
}

/**
 * Builds side-by-side comparison rows from real listing data only.
 * No winner is declared and no composite score is invented — differing
 * cells are highlighted so people can judge with transparent numbers.
 */
export function buildComparisonRows(properties: PropertyWithMedia[]): ComparisonRow[] {
  const definitions: { key: string; label: string; value: (p: PropertyWithMedia) => string }[] = [
    { key: 'total', label: 'Known monthly total', value: (p) => formatMonthlyCost(p.monthly_known_total) },
    { key: 'rent', label: 'Base rent', value: (p) => formatMonthlyCost(p.rent_monthly) },
    {
      key: 'deposit',
      label: 'Security deposit',
      value: (p) => (p.deposit_amount != null ? formatINR(p.deposit_amount) : 'Not stated'),
    },
    {
      key: 'brokerage',
      label: 'Intermediary charge declared',
      value: (p) => (hasBrokerageCharge(p) ? formatINR(p.brokerage_amount) : 'None declared'),
    },
    { key: 'type', label: 'Type', value: (p) => `${categoryLabel(p.category)} · ${listingTypeLabel(p.listing_type)}` },
    { key: 'config', label: 'Configuration', value: (p) => formatConfigLine(p) },
    {
      key: 'location',
      label: 'Location',
      value: (p) => [p.locality, p.city].filter(Boolean).join(', '),
    },
    { key: 'availability', label: 'Availability', value: (p) => formatAvailability(p) },
    {
      key: 'amenities',
      label: 'Amenities',
      value: (p) => (p.amenity_labels.length > 0 ? p.amenity_labels.join(', ') : 'None listed'),
    },
    {
      key: 'students',
      label: 'Students',
      value: (p) => (p.student_friendly ? 'Student-friendly' : 'Not stated'),
    },
    {
      key: 'pets',
      label: 'Pet policy',
      value: (p) => policyLabel(PET_POLICIES, p.pet_policy),
    },
  ];

  return definitions.map((definition) => {
    const values = properties.map(definition.value);
    return {
      key: definition.key,
      label: definition.label,
      values,
      differs: new Set(values).size > 1,
    };
  });
}
