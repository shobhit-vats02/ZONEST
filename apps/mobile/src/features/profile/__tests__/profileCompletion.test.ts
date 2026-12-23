/// <reference types="jest" />
import { computeProfileCompletion, firstNameOf, greetingForHour } from '../profileCompletion';
import type { Profile, UserPreferences } from '@/types/database';

const emptyProfile = {
  id: 'u1',
  email: 'a@b.co',
  full_name: null,
  phone: null,
  city: null,
  avatar_url: null,
  intro: null,
  onboarding_completed_at: null,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
} as Profile;

const emptyPrefs = {
  id: 'p1',
  user_id: 'u1',
  intentions: [],
  preferred_city: null,
  preferred_locality: null,
  budget_min_monthly: null,
  budget_max_monthly: null,
  move_in_period: null,
  accommodation_type: null,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
} as UserPreferences;

describe('computeProfileCompletion', () => {
  it('is 0% for an empty profile', () => {
    const result = computeProfileCompletion(emptyProfile, emptyPrefs);
    expect(result.percent).toBe(0);
    expect(result.fields).toHaveLength(8);
  });

  it('counts only fields that are actually filled', () => {
    const profile = { ...emptyProfile, full_name: 'Ada Lovelace', city: 'Vadodara' };
    const result = computeProfileCompletion(profile, emptyPrefs);
    // 2 of 8 fields complete -> 25%
    expect(result.percent).toBe(25);
  });

  it('reaches 100% only when every field is present', () => {
    const profile: Profile = {
      ...emptyProfile,
      full_name: 'Ada Lovelace',
      phone: '+91 90000 00000',
      city: 'Vadodara',
      avatar_url: 'https://example.com/a.jpg',
      intro: 'Hello',
    };
    const prefs: UserPreferences = {
      ...emptyPrefs,
      intentions: ['looking_for_rental'],
      budget_max_monthly: 9000,
      move_in_period: 'within_1_month',
    };
    expect(computeProfileCompletion(profile, prefs).percent).toBe(100);
  });

  it('accepts the auth display name as the name field', () => {
    const result = computeProfileCompletion(emptyProfile, emptyPrefs, 'Ada Lovelace');
    expect(result.fields.find((f) => f.key === 'name')?.complete).toBe(true);
  });
});

describe('helpers', () => {
  it('greetingForHour boundaries', () => {
    expect(greetingForHour(9)).toBe('Good morning');
    expect(greetingForHour(12)).toBe('Good afternoon');
    expect(greetingForHour(18)).toBe('Good evening');
    expect(greetingForHour(0)).toBe('Good morning');
  });

  it('firstNameOf handles blanks', () => {
    expect(firstNameOf('Ada Lovelace')).toBe('Ada');
    expect(firstNameOf('  Cher ')).toBe('Cher');
    expect(firstNameOf('')).toBeNull();
    expect(firstNameOf(null)).toBeNull();
  });
});
