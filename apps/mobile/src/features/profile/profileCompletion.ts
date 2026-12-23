import type { Profile, UserPreferences } from '@/types/database';

export interface CompletionField {
  key: string;
  label: string;
  complete: boolean;
}

function hasText(value: string | null | undefined): boolean {
  return typeof value === 'string' && value.trim().length > 0;
}

/**
 * Profile completion computed ONLY from fields the user actually filled.
 * Used by the dashboard greeting card and the profile screen — the number
 * is an honest reflection of stored data, never padded with placeholders.
 */
export function computeProfileCompletion(
  profile: Profile | null | undefined,
  preferences: UserPreferences | null | undefined,
  fallbackDisplayName?: string | null,
): { percent: number; fields: CompletionField[] } {
  const fields: CompletionField[] = [
    { key: 'name', label: 'Full name', complete: hasText(profile?.full_name) || hasText(fallbackDisplayName) },
    { key: 'city', label: 'City', complete: hasText(profile?.city) },
    { key: 'intro', label: 'Short introduction', complete: hasText(profile?.intro) },
    { key: 'phone', label: 'Phone number', complete: hasText(profile?.phone) },
    { key: 'avatar', label: 'Profile photo', complete: hasText(profile?.avatar_url) },
    { key: 'intentions', label: 'What brings you to ZONEST', complete: (preferences?.intentions?.length ?? 0) > 0 },
    { key: 'budget', label: 'Budget range', complete: preferences?.budget_max_monthly != null },
    { key: 'moveIn', label: 'Move-in timeline', complete: hasText(preferences?.move_in_period) },
  ];
  const completeCount = fields.filter((field) => field.complete).length;
  const percent = Math.round((completeCount / fields.length) * 100);
  return { percent, fields };
}

/** Time-of-day greeting used on the dashboard. */
export function greetingForHour(hour: number): string {
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function firstNameOf(name: string | null | undefined): string | null {
  if (!name) return null;
  const first = name.trim().split(/\s+/)[0];
  return first ? first : null;
}
