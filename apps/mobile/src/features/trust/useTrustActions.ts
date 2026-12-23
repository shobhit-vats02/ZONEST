import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { trackEvent } from '@/services/analyticsService';
import {
  blockUser,
  deleteMyAccount,
  readableTrustError,
  reportUser,
  submitVerification,
  unblockUser,
} from '@/services/trustService';
import type { UserReportCategory, VerificationDocKind } from './trustTypes';

/**
 * Shared trust mutations: block/unblock, user reports, ID
 * verification submission, and account deletion. Tracks the busy
 * target and surfaces readable errors; success invalidates the
 * related queries (and the connection lists, since blocking severs
 * connections).
 */
export function useTrustActions(userId: string | null) {
  const queryClient = useQueryClient();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const invalidate = () => {
    const keys = [
      ['my-blocks', userId],
      ['my-blocked-ids', userId],
      ['my-verification', userId],
      ['roommate-connections', userId],
      ['roommate-candidates', userId],
      ['roommate-candidate'],
      ['profile', userId],
    ];
    for (const queryKey of keys) void queryClient.invalidateQueries({ queryKey });
  };

  const guard = (targetId: string) => {
    setError(null);
    setBusyId(targetId);
  };

  const onError = (fallback: string) => (err: unknown) => {
    setBusyId(null);
    setError(readableTrustError(err, fallback));
  };

  const onDone = () => {
    setBusyId(null);
    invalidate();
  };

  const blockMutation = useMutation({
    mutationFn: (blockedId: string) => blockUser(userId as string, blockedId),
    onSuccess: onDone,
    onError: onError('Couldn’t block that person.'),
  });

  const unblockMutation = useMutation({
    mutationFn: (blockedId: string) => unblockUser(userId as string, blockedId),
    onSuccess: onDone,
    onError: onError('Couldn’t unblock that person.'),
  });

  const reportMutation = useMutation({
    mutationFn: (args: {
      reportedUserId: string;
      category: UserReportCategory;
      details: string | null;
      connectionId: string | null;
    }) => reportUser({ reporterId: userId as string, ...args }),
    onSuccess: () => {
      trackEvent('report_submitted', userId, { kind: 'user' });
      onDone();
    },
    onError: onError('Couldn’t send that report.'),
  });

  const verificationMutation = useMutation({
    mutationFn: (args: { docKind: VerificationDocKind; localUri: string }) =>
      submitVerification(userId as string, args.docKind, args.localUri),
    onSuccess: () => {
      trackEvent('verification_submitted', userId);
      onDone();
    },
    onError: onError('Couldn’t submit your ID. Check the photo and try again.'),
  });

  const deleteMutation = useMutation({
    mutationFn: () => deleteMyAccount(userId as string),
    onSuccess: onDone,
    onError: onError('Couldn’t delete your account. Please try again or contact support.'),
  });

  return {
    busyId,
    error,
    clearError: () => setError(null),
    isBusy: (targetId: string) => busyId === targetId,
    block: (blockedId: string) => {
      if (!userId) return;
      guard(blockedId);
      blockMutation.mutate(blockedId);
    },
    unblock: (blockedId: string) => {
      if (!userId) return;
      guard(blockedId);
      unblockMutation.mutate(blockedId);
    },
    report: (args: {
      reportedUserId: string;
      category: UserReportCategory;
      details: string | null;
      connectionId: string | null;
    }) => {
      if (!userId) return;
      guard(args.reportedUserId);
      reportMutation.mutate(args);
    },
    submitVerification: (docKind: VerificationDocKind, localUri: string) => {
      if (!userId) return;
      guard('verification-submit');
      verificationMutation.mutate({ docKind, localUri });
    },
    deleteAccount: () => {
      if (!userId) return;
      guard('delete-account');
      deleteMutation.mutate();
    },
  };
}
