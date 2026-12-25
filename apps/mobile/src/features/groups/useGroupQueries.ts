import { useQuery } from '@tanstack/react-query';

import { isSupabaseConfigured } from '@/constants/config';
import { DEMO_MODE_ENABLED, isDemoGroupId } from '@/demo/demoData';
import {
  fetchGroupById,
  fetchGroupInvitations,
  fetchGroupMembers,
  fetchGroupShortlist,
  fetchGroupVisitProposals,
  fetchGroupVotes,
  fetchInviteCandidates,
  fetchMyGroupInvitations,
  fetchMyGroups,
} from '@/services/groupService';
import { fetchSavedProperties } from '@/services/propertyService';

function canQueryGroupBackend(groupId: string | null | undefined) {
  return Boolean(groupId) && isSupabaseConfigured && !isDemoGroupId(groupId ?? '');
}

export function useMyGroups(userId: string | null | undefined) {
  return useQuery({
    queryKey: ['my-groups', userId],
    queryFn: () => fetchMyGroups(userId as string),
    enabled: Boolean(userId) && isSupabaseConfigured,
  });
}

export function useGroup(groupId: string | null | undefined) {
  return useQuery({
    queryKey: ['group', groupId],
    queryFn: () => fetchGroupById(groupId as string),
    enabled: Boolean(groupId) &&
      (isSupabaseConfigured || (DEMO_MODE_ENABLED && isDemoGroupId(groupId ?? ''))),
  });
}

export function useGroupMembers(groupId: string | null | undefined) {
  return useQuery({
    queryKey: ['group-members', groupId],
    queryFn: () => fetchGroupMembers(groupId as string),
    enabled: Boolean(groupId) &&
      (isSupabaseConfigured || (DEMO_MODE_ENABLED && isDemoGroupId(groupId ?? ''))),
  });
}

export function useMyGroupInvitations(userId: string | null | undefined) {
  return useQuery({
    queryKey: ['my-group-invitations', userId],
    queryFn: () => fetchMyGroupInvitations(userId as string),
    enabled: Boolean(userId) && isSupabaseConfigured,
  });
}

export function useGroupInvitations(groupId: string | null | undefined) {
  return useQuery({
    queryKey: ['group-invitations', groupId],
    queryFn: () => fetchGroupInvitations(groupId as string),
    enabled: canQueryGroupBackend(groupId),
  });
}

export function useInviteCandidates(userId: string | null | undefined) {
  return useQuery({
    queryKey: ['invite-candidates', userId],
    queryFn: () => fetchInviteCandidates(userId as string),
    enabled: Boolean(userId) && isSupabaseConfigured,
  });
}

export function useGroupShortlist(groupId: string | null | undefined) {
  return useQuery({
    queryKey: ['group-shortlist', groupId],
    queryFn: () => fetchGroupShortlist(groupId as string),
    enabled: canQueryGroupBackend(groupId),
  });
}

export function useGroupVotes(groupId: string | null | undefined, userId: string | null | undefined) {
  return useQuery({
    queryKey: ['group-votes', groupId, userId],
    queryFn: () => fetchGroupVotes(groupId as string, userId as string),
    enabled: canQueryGroupBackend(groupId) && Boolean(userId),
  });
}

/** My saved homes (Phase 2 query key, shared cache) — addable to a shortlist. */
export function useMySavedProperties(userId: string | null | undefined) {
  return useQuery({
    queryKey: ['saved-properties', userId],
    queryFn: () => fetchSavedProperties(userId as string),
    enabled: Boolean(userId) && isSupabaseConfigured,
  });
}

export function useGroupVisitProposals(
  groupId: string | null | undefined,
  userId: string | null | undefined,
) {
  return useQuery({
    queryKey: ['group-proposals', groupId, userId],
    queryFn: () => fetchGroupVisitProposals(groupId as string, userId as string),
    enabled: canQueryGroupBackend(groupId) && Boolean(userId),
  });
}
