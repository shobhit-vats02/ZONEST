import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { useEffect, useState } from 'react';

import type {
  AccommodationTypeKey,
  IntentionKey,
  MoveInPeriodKey,
} from '@/constants/onboarding';
import {
  parseBudgetText,
  type OnboardingStep1Values,
  type OnboardingStep3Values,
} from '@/lib/validation';
import type { Profile, UserPreferences } from '@/types/database';

/**
 * Onboarding draft state. Persisted on-device (AsyncStorage) so an
 * interrupted flow resumes where the user left it — including across
 * app restarts — before anything is written to Supabase. Only the
 * draft fields are persisted; transient UI flags are not.
 */

export type OnboardingStepNumber = 1 | 2 | 3 | 4;

export interface OnboardingDraft {
  step1: OnboardingStep1Values;
  intentions: IntentionKey[];
  step3: OnboardingStep3Values;
}

const EMPTY_DRAFT: OnboardingDraft = {
  step1: { fullName: '', phone: '', city: '', intro: '' },
  intentions: [],
  step3: {
    preferredCity: '',
    preferredLocality: '',
    budgetMinText: '',
    budgetMaxText: '',
    moveInPeriod: 'flexible',
    accommodationType: 'not_sure',
  },
};

interface OnboardingState extends OnboardingDraft {
  currentStep: OnboardingStepNumber;
  setCurrentStep: (step: OnboardingStepNumber) => void;
  setStep1: (values: OnboardingStep1Values) => void;
  setIntentions: (intentions: IntentionKey[]) => void;
  toggleIntention: (key: IntentionKey) => void;
  setStep3: (values: OnboardingStep3Values) => void;
  hydrateFromServer: (profile: Profile | null, preferences: UserPreferences | null) => void;
  clearDraft: () => void;
}

export const useOnboardingStore = create<OnboardingState>()(
  persist(
    (set) => ({
      ...EMPTY_DRAFT,
      currentStep: 1,

      setCurrentStep: (step) => set({ currentStep: step }),
      setStep1: (values) => set({ step1: values }),
      setIntentions: (intentions) => set({ intentions }),
      toggleIntention: (key) =>
        set((state) => ({
          intentions: state.intentions.includes(key)
            ? state.intentions.filter((item) => item !== key)
            : [...state.intentions, key],
        })),
      setStep3: (values) => set({ step3: values }),

      hydrateFromServer: (profile, preferences) =>
        set((state) => {
          // Never clobber an in-progress local draft with server values.
          const draftIsEmpty =
            state.step1.fullName === '' &&
            state.step1.city === '' &&
            state.intentions.length === 0;
          if (!draftIsEmpty) return state;
          return {
            step1: {
              fullName: profile?.full_name ?? '',
              phone: profile?.phone ?? '',
              city: profile?.city ?? '',
              intro: profile?.intro ?? '',
              avatarUrl: profile?.avatar_url ?? undefined,
            },
            intentions: (preferences?.intentions ?? []) as IntentionKey[],
            step3: {
              preferredCity: preferences?.preferred_city ?? '',
              preferredLocality: preferences?.preferred_locality ?? '',
              budgetMinText:
                preferences?.budget_min_monthly != null
                  ? String(Math.round(preferences.budget_min_monthly))
                  : '',
              budgetMaxText:
                preferences?.budget_max_monthly != null
                  ? String(Math.round(preferences.budget_max_monthly))
                  : '',
              moveInPeriod: (preferences?.move_in_period as MoveInPeriodKey) ?? 'flexible',
              accommodationType:
                (preferences?.accommodation_type as AccommodationTypeKey) ?? 'not_sure',
            },
          };
        }),

      clearDraft: () =>
        set({
          step1: EMPTY_DRAFT.step1,
          intentions: [],
          step3: EMPTY_DRAFT.step3,
          currentStep: 1,
        }),
    }),
    {
      name: 'zonest.onboarding-draft.v1',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        step1: state.step1,
        intentions: state.intentions,
        step3: state.step3,
        currentStep: state.currentStep,
      }),
    },
  ),
);

export function useOnboardingDraftHydrated(): boolean {
  const [hydrated, setHydrated] = useState(() =>
    useOnboardingStore.persist.hasHydrated(),
  );

  useEffect(() => {
    const markHydrated = () => {
      setTimeout(() => setHydrated(true), 0);
    };
    const unsubscribe = useOnboardingStore.persist.onFinishHydration(markHydrated);
    if (useOnboardingStore.persist.hasHydrated()) markHydrated();
    return unsubscribe;
  }, []);

  return hydrated;
}

/** Builds the exact Supabase favourite write used at completion. */
export function buildCompletionPayload(draft: OnboardingDraft) {
  return {
    profile: {
      full_name: draft.step1.fullName.trim(),
      phone: draft.step1.phone.trim() || null,
      city: draft.step1.city.trim(),
      intro: draft.step1.intro.trim() || null,
      ...(draft.step1.avatarUrl ? { avatar_url: draft.step1.avatarUrl } : {}),
      onboarding_completed_at: new Date().toISOString(),
    },
    preferences: {
      intentions: [...draft.intentions],
      preferred_city: draft.step3.preferredCity.trim() || null,
      preferred_locality: draft.step3.preferredLocality.trim() || null,
      budget_min_monthly: parseBudgetText(draft.step3.budgetMinText),
      budget_max_monthly: parseBudgetText(draft.step3.budgetMaxText),
      move_in_period: draft.step3.moveInPeriod,
      accommodation_type: draft.step3.accommodationType,
    },
  };
}
