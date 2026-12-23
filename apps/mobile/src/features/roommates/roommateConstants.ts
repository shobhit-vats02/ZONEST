// Lifestyle question option sets. Keys persist in the database
// (lifestyle_profiles columns) — extend additively, never rename.

export interface LifestyleOption {
  key: string;
  label: string;
}

export const SLEEP_SCHEDULES: LifestyleOption[] = [
  { key: 'early_bird', label: 'Early bird' },
  { key: 'night_owl', label: 'Night owl' },
  { key: 'flexible', label: 'Flexible / varies' },
];

export const WAKE_BUCKETS: LifestyleOption[] = [
  { key: 'before_6', label: 'Before 6 AM' },
  { key: 'm6_8', label: '6 – 8 AM' },
  { key: 'm8_10', label: '8 – 10 AM' },
  { key: 'after_10', label: 'After 10 AM' },
];

export const CLEANLINESS_LABELS: Record<number, string> = {
  1: 'Very relaxed',
  2: 'Easy-going',
  3: 'Moderate',
  4: 'Tidy',
  5: 'Spotless',
};

export const STUDY_WORK_STYLES: LifestyleOption[] = [
  { key: 'morning_focus', label: 'Focus in the mornings' },
  { key: 'night_focus', label: 'Focus late at night' },
  { key: 'office_hours', label: 'Regular office/study hours' },
  { key: 'flexible', label: 'Flexible' },
  { key: 'mostly_away', label: 'Out most of the day' },
];

export const FOOD_HABITS: LifestyleOption[] = [
  { key: 'veg', label: 'Vegetarian' },
  { key: 'vegan', label: 'Vegan' },
  { key: 'eggetarian', label: 'Eggetarian' },
  { key: 'nonveg', label: 'Non-vegetarian' },
];

export const COOKING_FREQUENCIES: LifestyleOption[] = [
  { key: 'daily', label: 'Cook daily' },
  { key: 'often', label: 'Cook often' },
  { key: 'rarely', label: 'Rarely cook' },
  { key: 'never', label: 'Eats out / orders in' },
];

export const SMOKING_OPTIONS: LifestyleOption[] = [
  { key: 'never', label: 'Never' },
  { key: 'occasional_outdoor', label: 'Occasionally, outdoors only' },
  { key: 'regular_outdoor', label: 'Regularly, outdoors only' },
  { key: 'regular_indoor', label: 'Regularly, indoors too' },
];

export const DRINKING_OPTIONS: LifestyleOption[] = [
  { key: 'never', label: 'Never' },
  { key: 'socially', label: 'Socially, sometimes' },
  { key: 'regularly', label: 'Regularly at home' },
];

export const GUEST_FREQUENCIES: LifestyleOption[] = [
  { key: 'rarely', label: 'Rarely' },
  { key: 'sometimes', label: 'Sometimes' },
  { key: 'weekly', label: 'Weekly' },
  { key: 'often', label: 'Often' },
];

export const SOCIAL_STYLES: LifestyleOption[] = [
  { key: 'homebody', label: 'Homebody' },
  { key: 'balanced', label: 'Balanced' },
  { key: 'social', label: 'Social — loves hosting' },
];

export const NOISE_LABELS: Record<number, string> = {
  1: 'Needs quiet',
  2: 'Prefers calm',
  3: 'Moderate',
  4: 'Okay with lively',
  5: 'Lively is fine',
};

export const SHARING_OPTIONS: LifestyleOption[] = [
  { key: 'private_only', label: 'Private room only' },
  { key: 'shared_ok', label: 'Okay sharing a room' },
  { key: 'either', label: 'Either works' },
];

export const OCCUPATION_OPTIONS: LifestyleOption[] = [
  { key: 'student', label: 'Student' },
  { key: 'working_professional', label: 'Working professional' },
  { key: 'both', label: 'Studying + working' },
  { key: 'other', label: 'Other' },
];

export function optionLabel(options: LifestyleOption[], key: string | null | undefined): string {
  if (!key) return 'Not stated';
  return options.find((option) => option.key === key)?.label ?? key;
}
