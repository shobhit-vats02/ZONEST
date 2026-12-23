import type { ListingFormValues } from '@/features/properties/propertyTypes';

export type FieldErrors = Partial<Record<keyof ListingFormValues, string>>;

const MONEY_RE = /^\d+(\.\d{1,2})?$/;
const INT_RE = /^\d+$/;

export function isMoneyText(text: string): boolean {
  const trimmed = text.trim().replace(/,/g, '');
  return trimmed === '' || MONEY_RE.test(trimmed);
}

export function isIntText(text: string): boolean {
  const trimmed = text.trim();
  return trimmed === '' || INT_RE.test(trimmed);
}

function parseNumberOrNull(text: string): number | null {
  const trimmed = text.trim().replace(/,/g, '');
  if (trimmed === '') return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

/** Per-step validation for the listing wizard (draft-friendly). */
export function validateListingStep(
  step: number,
  values: ListingFormValues,
): FieldErrors {
  const errors: FieldErrors = {};

  if (step === 1) {
    const title = values.title.trim();
    if (title.length < 3) errors.title = 'Give your listing a clear title (3+ characters).';
    if (title.length > 120) errors.title = 'Keep the title under 120 characters.';
    if (values.description.trim().length > 4000) {
      errors.description = 'Description must be under 4,000 characters.';
    }
    if (!values.category) errors.category = 'Choose a property category.';
    if (!values.listingType) errors.listingType = 'Choose how the space is offered.';
  }

  if (step === 2) {
    if (values.city.trim().length === 0) errors.city = 'City is required.';
    const postal = values.postalCode.trim();
    if (postal !== '' && !/^\d{6}$/.test(postal)) {
      errors.postalCode = 'Enter a 6-digit PIN code, or leave it blank.';
    }
    const latitude = parseNumberOrNull(values.latitudeText);
    if (values.latitudeText.trim() !== '' && (latitude == null || latitude < -90 || latitude > 90)) {
      errors.latitudeText = 'Latitude must be between -90 and 90.';
    }
    const longitude = parseNumberOrNull(values.longitudeText);
    if (
      values.longitudeText.trim() !== '' &&
      (longitude == null || longitude < -180 || longitude > 180)
    ) {
      errors.longitudeText = 'Longitude must be between -180 and 180.';
    }
  }

  if (step === 3) {
    const intFields: [keyof ListingFormValues, string][] = [
      ['bedroomsText', 'Bedrooms'],
      ['bathroomsText', 'Bathrooms'],
      ['balconiesText', 'Balconies'],
      ['availableRoomsText', 'Available rooms'],
      ['totalOccupancyText', 'Total occupancy'],
      ['currentOccupantsText', 'Current occupants'],
      ['floorText', 'Floor number'],
      ['totalFloorsText', 'Total floors'],
    ];
    for (const [field, label] of intFields) {
      if (!isIntText(values[field] as string)) errors[field] = `${label} must be a whole number.`;
    }
    const totalOccupancy = parseNumberOrNull(values.totalOccupancyText);
    const currentOccupants = parseNumberOrNull(values.currentOccupantsText);
    if (
      totalOccupancy != null &&
      currentOccupants != null &&
      currentOccupants > totalOccupancy
    ) {
      errors.currentOccupantsText = 'Current occupants can’t exceed total occupancy.';
    }
    const floor = parseNumberOrNull(values.floorText);
    const totalFloors = parseNumberOrNull(values.totalFloorsText);
    if (floor != null && totalFloors != null && floor > totalFloors) {
      errors.floorText = 'Floor number can’t exceed total floors.';
    }
  }

  if (step === 4) {
    const moneyFields: [keyof ListingFormValues, string, boolean][] = [
      ['rentText', 'Monthly rent', true],
      ['depositText', 'Deposit', false],
      ['maintenanceText', 'Maintenance', false],
      ['electricityText', 'Electricity estimate', false],
      ['waterText', 'Water charges', false],
      ['internetText', 'Internet charges', false],
      ['otherRecurringText', 'Other recurring charges', false],
      ['oneTimeText', 'One-time charges', false],
      ['brokerageText', 'Intermediary charge', false],
    ];
    for (const [field, label, required] of moneyFields) {
      const raw = (values[field] as string).trim();
      if (required && raw === '') {
        errors[field] = `${label} is required.`;
      } else if (!isMoneyText(raw)) {
        errors[field] = `${label} must be an amount like 8500 or 8500.50.`;
      }
    }
    const rent = parseNumberOrNull(values.rentText);
    if (rent != null && rent <= 0 && !errors.rentText) {
      errors.rentText = 'Monthly rent must be more than zero.';
    }
    if (!isIntText(values.minDurationText)) errors.minDurationText = 'Whole months only.';
    if (!isIntText(values.maxDurationText)) errors.maxDurationText = 'Whole months only.';
    const minDuration = parseNumberOrNull(values.minDurationText);
    const maxDuration = parseNumberOrNull(values.maxDurationText);
    if (minDuration != null && maxDuration != null && minDuration > maxDuration) {
      errors.maxDurationText = 'Maximum duration can’t be less than minimum.';
    }
  }

  return errors;
}

function flattenErrors(errors: FieldErrors): string[] {
  return Object.values(errors).filter((message): message is string => Boolean(message));
}

/** Minimum viable draft: database-not-null fields only. */
export function validateListingForDraft(values: ListingFormValues): string[] {
  const messages: string[] = [];
  if (values.title.trim().length < 3) messages.push('Add a listing title (3+ characters).');
  if (!values.category) messages.push('Choose a property category.');
  if (!values.listingType) messages.push('Choose how the space is offered.');
  if (values.city.trim().length === 0) messages.push('Add the city.');
  const rent = parseNumberOrNull(values.rentText);
  if (rent == null || rent <= 0) messages.push('Add a monthly rent above zero.');
  return messages;
}

/** Full publish gate: everything a tenant needs to judge the home. */
export function validateListingForPublish(
  values: ListingFormValues,
  imageCount: number,
): string[] {
  const messages = [
    ...flattenErrors(validateListingStep(1, values)),
    ...flattenErrors(validateListingStep(2, values)),
    ...flattenErrors(validateListingStep(3, values)),
    ...flattenErrors(validateListingStep(4, values)),
  ];
  if (values.description.trim().length < 20 && !messages.some((m) => m.includes('Description'))) {
    messages.push('Add a description of at least 20 characters so tenants know the home.');
  }
  if (values.addressLine.trim().length === 0) messages.push('Add the property address.');
  if (values.locality.trim().length === 0) messages.push('Add the locality / area.');
  if (imageCount < 1) messages.push('Add at least one photo before publishing.');
  return [...new Set(messages)];
}
