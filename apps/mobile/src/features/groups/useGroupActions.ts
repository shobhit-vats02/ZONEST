import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import type { GroupInvitation, GroupVote, ProposalResponse } from './groupTypes';
import {
  addToGroupShortlist,
  cancelGroupInvitation,
  cancelGroupVisitProposal,
  castGroupVote,
  createGroupVisitProposal,
  createHousingGroup,
  leaveGroup,
  readableGroupError,
  removeFromGroupShortlist,
  removeGroupMember,
  respondToGroupInvitation,
  respondToGroupVisitProposal,
  sendGroupInvitation,
  setGroupMemberRole,
} from '@/services/groupService';
import { trackEvent } from '@/services/analyticsService';

/**
 * Shared group mutations for the groups home, detail, invite picker,
 * shortlist, and visit planning. Tracks which target is busy and
 * surfaces a readable error string; successful actions invalidate
 * every group-derived query.
 */
export function useGroupActions(userId: string | null) {
  const queryClient = useQueryClient();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const invalidate = () => {
    const keys = [
      ['my-groups', userId],
      ['group'],
      ['group-members'],
      ['my-group-invitations', userId],
      ['group-invitations'],
      ['invite-candidates', userId],
      ['group-shortlist'],
      ['group-votes'],
      ['group-proposals'],
    ];
    for (const queryKey of keys) void queryClient.invalidateQueries({ queryKey });
  };

  const guard = (targetId: string) => {
    setError(null);
    setBusyId(targetId);
  };

  const onError = (fallback: string) => (err: unknown) => {
    setBusyId(null);
    setError(readableGroupError(err, fallback));
  };

  const onDone = () => {
    setBusyId(null);
    invalidate();
  };

  const createMutation = useMutation({
    mutationFn: (name: string) => createHousingGroup(userId as string, name),
    onSuccess: () => {
      trackEvent('group_created', userId);
      onDone();
    },
    onError: onError('Couldn’t create that group.'),
  });

  const inviteMutation = useMutation({
    mutationFn: (args: { groupId: string; inviteeId: string }) =>
      sendGroupInvitation(args.groupId, userId as string, args.inviteeId),
    onSuccess: onDone,
    onError: onError('Couldn’t send that invitation.'),
  });

  const respondMutation = useMutation({
    mutationFn: (args: { invitation: GroupInvitation; status: 'accepted' | 'declined' }) =>
      respondToGroupInvitation(args.invitation, args.status),
    onSuccess: onDone,
    onError: onError('Couldn’t update that invitation.'),
  });

  const cancelInvitationMutation = useMutation({
    mutationFn: (invitationId: string) => cancelGroupInvitation(invitationId),
    onSuccess: onDone,
    onError: onError('Couldn’t cancel that invitation.'),
  });

  const leaveMutation = useMutation({
    mutationFn: (groupId: string) => leaveGroup(groupId, userId as string),
    onSuccess: onDone,
    onError: onError('Couldn’t leave that group.'),
  });

  const setRoleMutation = useMutation({
    mutationFn: (args: { groupId: string; targetUserId: string; role: 'admin' | 'member' }) =>
      setGroupMemberRole(args.groupId, args.targetUserId, args.role),
    onSuccess: onDone,
    onError: onError('Couldn’t update that member’s role.'),
  });

  const removeMemberMutation = useMutation({
    mutationFn: (args: { groupId: string; targetUserId: string }) =>
      removeGroupMember(args.groupId, args.targetUserId),
    onSuccess: onDone,
    onError: onError('Couldn’t remove that member.'),
  });

  const addShortlistMutation = useMutation({
    mutationFn: (args: { groupId: string; propertyId: string }) =>
      addToGroupShortlist(args.groupId, userId as string, args.propertyId),
    onSuccess: onDone,
    onError: onError('Couldn’t add that home to the shortlist.'),
  });

  const removeShortlistMutation = useMutation({
    mutationFn: (args: { groupId: string; propertyId: string }) =>
      removeFromGroupShortlist(args.groupId, args.propertyId),
    onSuccess: onDone,
    onError: onError('Couldn’t remove that home from the shortlist.'),
  });

  const voteMutation = useMutation({
    mutationFn: (args: { groupId: string; propertyId: string; vote: GroupVote }) =>
      castGroupVote(args.groupId, args.propertyId, userId as string, args.vote),
    onSuccess: onDone,
    onError: onError('Couldn’t save your vote.'),
  });

  const proposeMutation = useMutation({
    mutationFn: (args: {
      groupId: string;
      propertyId: string;
      requestedDate: string;
      startTime: string;
      endTime: string;
      note: string | null;
    }) => createGroupVisitProposal({ ...args, proposedBy: userId as string }),
    onSuccess: onDone,
    onError: onError('Couldn’t propose that visit.'),
  });

  const cancelProposalMutation = useMutation({
    mutationFn: (proposalId: string) => cancelGroupVisitProposal(proposalId),
    onSuccess: onDone,
    onError: onError('Couldn’t cancel that proposal.'),
  });

  const respondProposalMutation = useMutation({
    mutationFn: (args: { proposalId: string; response: ProposalResponse }) =>
      respondToGroupVisitProposal(args.proposalId, userId as string, args.response),
    onSuccess: onDone,
    onError: onError('Couldn’t save your response.'),
  });

  return {
    busyId,
    error,
    clearError: () => setError(null),
    isBusy: (targetId: string) => busyId === targetId,
    createGroup: (name: string) => {
      if (!userId) return;
      guard('create-group');
      createMutation.mutate(name);
    },
    invite: (groupId: string, inviteeId: string) => {
      if (!userId) return;
      guard(inviteeId);
      inviteMutation.mutate({ groupId, inviteeId });
    },
    respond: (invitation: GroupInvitation, status: 'accepted' | 'declined') => {
      guard(invitation.id);
      respondMutation.mutate({ invitation, status });
    },
    cancelInvitation: (invitationId: string) => {
      guard(invitationId);
      cancelInvitationMutation.mutate(invitationId);
    },
    leave: (groupId: string) => {
      guard(groupId);
      leaveMutation.mutate(groupId);
    },
    removeMember: (groupId: string, targetUserId: string) => {
      guard(targetUserId);
      removeMemberMutation.mutate({ groupId, targetUserId });
    },
    setMemberRole: (groupId: string, targetUserId: string, role: 'admin' | 'member') => {
      guard(`${targetUserId}:role`);
      setRoleMutation.mutate({ groupId, targetUserId, role });
    },
    addToShortlist: (groupId: string, propertyId: string) => {
      if (!userId) return;
      guard(propertyId);
      addShortlistMutation.mutate({ groupId, propertyId });
    },
    removeFromShortlist: (groupId: string, propertyId: string) => {
      guard(propertyId);
      removeShortlistMutation.mutate({ groupId, propertyId });
    },
    vote: (groupId: string, propertyId: string, vote: GroupVote) => {
      if (!userId) return;
      guard(`vote:${propertyId}`);
      voteMutation.mutate({ groupId, propertyId, vote });
    },
    proposeVisit: (args: {
      groupId: string;
      propertyId: string;
      requestedDate: string;
      startTime: string;
      endTime: string;
      note: string | null;
    }) => {
      if (!userId) return;
      guard('propose-visit');
      proposeMutation.mutate(args);
    },
    cancelProposal: (proposalId: string) => {
      guard(proposalId);
      cancelProposalMutation.mutate(proposalId);
    },
    respondProposal: (proposalId: string, response: ProposalResponse) => {
      if (!userId) return;
      guard(proposalId);
      respondProposalMutation.mutate({ proposalId, response });
    },
  };
}
