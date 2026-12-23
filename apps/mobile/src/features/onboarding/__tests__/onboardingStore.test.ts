/// <reference types="jest" />
import type { Profile, UserPreferences } from '@/types/database';

import { buildCompletionPayload, useOnboardingStore } from '../onboardingStore';

const profile = {
  id: 'u1',
  email: 'a@b.co',
  full_name: 'Server Name',
  phone: null,
  city: 'Vadodara',
  avatar_url: null,
  intro: 'From server',
  onboarding_completed_at: null,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
} as Profile;

const prefs = {
  id: 'p1',
  user_id: 'u1',
  intentions: ['need_both'],
  preferred_city: 'Vadodara',
  preferred_locality: null,
  budget_min_monthly: 5000,
  budget_max_monthly: 9000,
  move_in_period: 'within_1_month',
  accommodation_type: 'shared_flat',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
} as UserPreferences;

beforeEach(async () => {
  // Let persist rehydration settle, then reset to a known empty draft.
  await new Promise((resolve) => setTimeout(resolve, 0));
  useOnboardingStore.getState().clearDraft();
});

describe('onboarding draft store', () => {
  it('toggleIntention adds and removes without duplicates', () => {
    const store = useOnboardingStore.getState();
    store.toggleIntention('looking_for_rental');
    store.toggleIntention('need_both');
    expect(useOnboardingStore.getState().intentions).toEqual([
      'looking_for_rental',
      'need_both',
    ]);
    store.toggleIntention('looking_for_rental');
    expect(useOnboardingStore.getState().intentions).toEqual(['need_both']);
  });

  it('hydrates from server only into an empty draft', () => {
    useOnboardingStore.getState().hydrateFromServer(profile, prefs);
    const hydrated = useOnboardingStore.getState();
    expect(hydrated.step1.fullName).toBe('Server Name');
    expect(hydrated.intentions).toEqual(['need_both']);
    expect(hydrated.step3.budgetMaxText).toBe('9000');

    // A second hydration must not clobber local edits.
    hydrated.setStep1({ fullName: 'Local Edit', phone: '', city: 'Surat', intro: '' });
    useOnboardingStore.getState().hydrateFromServer(profile, prefs);
    expect(useOnboardingStore.getState().step1.fullName).toBe('Local Edit');
  });

  it('clearDraft resets steps and fields', () => {
    const store = useOnboardingStore.getState();
    store.setCurrentStep(3);
    store.toggleIntention('looking_for_roommate');
    store.clearDraft();
    const state = useOnboardingStore.getState();
    expect(state.currentStep).toBe(1);
    expect(state.intentions).toEqual([]);
  });
});

describe('buildCompletionPayload', () => {
  it('trims text, converts budgets and stamps completion', () => {
    const payload = buildCompletionPayload({
      step1: {
        fullName: '  Ada Lovelace ',
        phone: ' ',
        city: ' Vadodara ',
        intro: ' Hello ',
        avatarUrl: 'https://example.com/avatar.jpg',
      },
      intentions: ['looking_for_rental'],
      step3: {
        preferredCity: ' Vadodara ',
        preferredLocality: '',
        budgetMinText: '5000',
        budgetMaxText: '9000',
        moveInPeriod: 'within_1_month',
        accommodationType: 'shared_flat',
      },
    });

    expect(payload.profile.full_name).toBe('Ada Lovelace');
    expect(payload.profile.phone).toBeNull();
    expect(payload.profile.city).toBe('Vadodara');
    expect(payload.profile.avatar_url).toBe('https://example.com/avatar.jpg');
    expect(payload.profile.onboarding_completed_at).toBeTruthy();
    expect(payload.preferences.budget_min_monthly).toBe(5000);
    expect(payload.preferences.budget_max_monthly).toBe(9000);
    expect(payload.preferences.preferred_locality).toBeNull();
  });

  it('omits avatar_url when no remote photo exists', () => {
    const payload = buildCompletionPayload({
      step1: { fullName: 'Ada', phone: '', city: 'Vadodara', intro: '' },
      intentions: [],
      step3: {
        preferredCity: '',
        preferredLocality: '',
        budgetMinText: '',
        budgetMaxText: '',
        moveInPeriod: 'flexible',
        accommodationType: 'not_sure',
      },
    });
    expect('avatar_url' in payload.profile).toBe(false);
    expect(payload.preferences.budget_min_monthly).toBeNull();
  });
});
