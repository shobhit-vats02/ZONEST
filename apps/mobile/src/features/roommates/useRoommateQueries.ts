import { useQuery } from '@tanstack/react-query';

import { isSupabaseConfigured } from '@/constants/config';
import { DEMO_MODE_ENABLED, isDemoRoommateId } from '@/demo/demoData';
import { useUserPreferencesQuery } from '@/features/profile/useProfileQueries';
import {
  emptyLifestyleAnswers,
  fetchCandidateById,
  fetchConnections,
  fetchDiscoveryCandidates,
  fetchMessages,
  fetchMyLifestyle,
} from '@/services/roommateService';

import type { CompatibilityInputs } from './roommateTypes';

export function useMyLifestyle(userId: string | null | undefined) {
  return useQuery({
    queryKey: ['my-lifestyle', userId],
    queryFn: () => fetchMyLifestyle(userId as string),
    enabled: Boolean(userId) && isSupabaseConfigured,
  });
}

export function useDiscoveryCandidates(userId: string | null | undefined) {
  return useQuery({
    queryKey: ['roommate-candidates', userId],
    queryFn: () => fetchDiscoveryCandidates(userId as string),
    enabled: Boolean(userId) && isSupabaseConfigured,
  });
}

export function useCandidate(userId: string | null | undefined) {
  return useQuery({
    queryKey: ['roommate-candidate', userId],
    queryFn: () => fetchCandidateById(userId as string),
    enabled: Boolean(userId) &&
      (isSupabaseConfigured || (DEMO_MODE_ENABLED && isDemoRoommateId(userId ?? ''))),
  });
}

export function useConnections(userId: string | null | undefined) {
  return useQuery({
    queryKey: ['roommate-connections', userId],
    queryFn: () => fetchConnections(userId as string),
    enabled: Boolean(userId) && isSupabaseConfigured,
  });
}

export function useChatMessages(connectionId: string | null | undefined) {
  return useQuery({
    queryKey: ['roommate-messages', connectionId],
    queryFn: () => fetchMessages(connectionId as string),
    enabled: Boolean(connectionId) && isSupabaseConfigured,
    // Safety-net poll alongside the Realtime subscription in ChatScreen.
    refetchInterval: 15000,
  });
}

/**
 * Combines my lifestyle answers with my Phase 1 preferences (budget +
 * city) into the engine's input shape. Preferences come from the
 * existing onboarding/profile query so Phase 1 edits flow straight in.
 */
export function useMyCompatibilityInputs(
  userId: string | null | undefined,
): CompatibilityInputs | null {
  const lifestyleQuery = useMyLifestyle(userId);
  const preferencesQuery = useUserPreferencesQuery(userId);
  if (!userId) return null;
  const lifestyle = lifestyleQuery.data;
  const preferences = preferencesQuery.data;
  return {
    lifestyle: lifestyle
      ? {
          sleepSchedule: lifestyle.sleepSchedule,
          wakeBucket: lifestyle.wakeBucket,
          cleanliness: lifestyle.cleanliness,
          studyWorkStyle: lifestyle.studyWorkStyle,
          foodHabit: lifestyle.foodHabit,
          cookingFrequency: lifestyle.cookingFrequency,
          smoking: lifestyle.smoking,
          drinking: lifestyle.drinking,
          guestsFrequency: lifestyle.guestsFrequency,
          socialStyle: lifestyle.socialStyle,
          noiseTolerance: lifestyle.noiseTolerance,
          sharingComfort: lifestyle.sharingComfort,
          hasPets: lifestyle.hasPets,
          petAllergy: lifestyle.petAllergy,
          occupation: lifestyle.occupation,
        }
      : emptyLifestyleAnswers(),
    budgetMinMonthly: preferences?.budget_min_monthly != null ? Number(preferences.budget_min_monthly) : null,
    budgetMaxMonthly: preferences?.budget_max_monthly != null ? Number(preferences.budget_max_monthly) : null,
    preferredCity: preferences?.preferred_city ?? null,
  };
}
