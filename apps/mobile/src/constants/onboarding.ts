// Onboarding/short-form option sets (Phase 1). Keys are persisted in
// user_preferences.intentions etc.; labels are display copy. Phase 2/3
// extend these sets additively — never rename a persisted key.

export const INTENTION_KEYS = [
  'looking_for_rental',
  'looking_for_roommate',
  'need_both',
  'have_room_need_roommate',
  'group_need_property',
] as const;
export type IntentionKey = (typeof INTENTION_KEYS)[number];

export interface IntentionOption {
  key: IntentionKey;
  title: string;
  description: string;
}

export const INTENTIONS: IntentionOption[] = [
  {
    key: 'looking_for_rental',
    title: 'I am looking for a rental property',
    description: 'Browse homes listed directly by owners.',
  },
  {
    key: 'looking_for_roommate',
    title: 'I am looking for a roommate',
    description: 'Find people whose lifestyle fits yours.',
  },
  {
    key: 'need_both',
    title: 'I need both a property and a roommate',
    description: 'Start with either — ZONEST connects the two.',
  },
  {
    key: 'have_room_need_roommate',
    title: 'I have a room and need a roommate',
    description: 'Share your space with a compatible person.',
  },
  {
    key: 'group_need_property',
    title: 'We are a group and need a property',
    description: 'Search together with a shared budget.',
  },
];

export const MOVE_IN_PERIOD_KEYS = [
  'immediately',
  'within_1_month',
  'within_3_months',
  'flexible',
  'not_sure',
] as const;
export type MoveInPeriodKey = (typeof MOVE_IN_PERIOD_KEYS)[number];

export const MOVE_IN_PERIODS: { key: MoveInPeriodKey; label: string }[] = [
  { key: 'immediately', label: 'Immediately' },
  { key: 'within_1_month', label: 'Within a month' },
  { key: 'within_3_months', label: 'Within 3 months' },
  { key: 'flexible', label: 'Flexible' },
  { key: 'not_sure', label: 'Not sure yet' },
];

export const ACCOMMODATION_TYPE_KEYS = [
  'flat_apartment',
  'independent_house',
  'studio',
  'private_room',
  'shared_room',
  'shared_flat',
  'not_sure',
] as const;
export type AccommodationTypeKey = (typeof ACCOMMODATION_TYPE_KEYS)[number];

export const ACCOMMODATION_TYPES: { key: AccommodationTypeKey; label: string }[] = [
  { key: 'flat_apartment', label: 'Flat / apartment' },
  { key: 'independent_house', label: 'Independent house' },
  { key: 'studio', label: 'Studio' },
  { key: 'private_room', label: 'Private room (PG)' },
  { key: 'shared_room', label: 'Shared room (PG)' },
  { key: 'shared_flat', label: 'Shared flat, own bedroom' },
  { key: 'not_sure', label: 'Not sure yet' },
];

export function intentionLabel(key: string): string {
  return INTENTIONS.find((option) => option.key === key)?.title ?? key;
}

export function moveInPeriodLabel(key: string | null | undefined): string {
  if (!key) return '—';
  return MOVE_IN_PERIODS.find((option) => option.key === key)?.label ?? key;
}

export function accommodationTypeLabel(key: string | null | undefined): string {
  if (!key) return '—';
  return ACCOMMODATION_TYPES.find((option) => option.key === key)?.label ?? key;
}
