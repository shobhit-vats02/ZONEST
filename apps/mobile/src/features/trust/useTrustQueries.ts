import { useQuery } from '@tanstack/react-query';

import { isSupabaseConfigured } from '@/constants/config';
import {
  fetchBlockedIds,
  fetchMyBlocks,
  fetchMyLatestVerification,
} from '@/services/trustService';

export function useMyBlocks(userId: string | null | undefined) {
  return useQuery({
    queryKey: ['my-blocks', userId],
    queryFn: () => fetchMyBlocks(userId as string),
    enabled: Boolean(userId) && isSupabaseConfigured,
  });
}

export function useBlockedIds(userId: string | null | undefined) {
  return useQuery({
    queryKey: ['my-blocked-ids', userId],
    queryFn: () => fetchBlockedIds(userId as string),
    enabled: Boolean(userId) && isSupabaseConfigured,
  });
}

export function useMyVerification(userId: string | null | undefined) {
  return useQuery({
    queryKey: ['my-verification', userId],
    queryFn: () => fetchMyLatestVerification(userId as string),
    enabled: Boolean(userId) && isSupabaseConfigured,
  });
}
