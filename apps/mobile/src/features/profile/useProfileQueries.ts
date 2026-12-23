import { useQuery } from '@tanstack/react-query';

import { isSupabaseConfigured } from '@/constants/config';
import {
  fetchProfile,
  fetchUserPreferences,
} from '@/services/profileService';

export function useProfileQuery(userId: string | null | undefined) {
  return useQuery({
    queryKey: ['profile', userId],
    queryFn: () => fetchProfile(userId as string),
    enabled: Boolean(userId) && isSupabaseConfigured,
    staleTime: 30_000,
  });
}

export function useUserPreferencesQuery(userId: string | null | undefined) {
  return useQuery({
    queryKey: ['user-preferences', userId],
    queryFn: () => fetchUserPreferences(userId as string),
    enabled: Boolean(userId) && isSupabaseConfigured,
    staleTime: 30_000,
  });
}
