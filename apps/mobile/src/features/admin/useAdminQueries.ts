import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { isSupabaseConfigured } from '@/constants/config';
import type { ReportStatus } from '@/features/trust/trustTypes';
import {
  fetchAdminReports,
  fetchPendingVerifications,
  hideProperty,
  readableAdminError,
  reviewVerification,
  setListingReportStatus,
  setUserReportStatus,
  setUserSuspension,
} from '@/services/adminService';

export function useAdminReports(enabled: boolean) {
  return useQuery({
    queryKey: ['admin-report-queue'],
    queryFn: fetchAdminReports,
    enabled: enabled && isSupabaseConfigured,
  });
}

export function usePendingVerifications(enabled: boolean) {
  return useQuery({
    queryKey: ['admin-verifications'],
    queryFn: fetchPendingVerifications,
    enabled: enabled && isSupabaseConfigured,
  });
}

/** Admin mutations. RLS is the real gate; these surface readable refusals. */
export function useAdminActions(adminUserId: string | null) {
  const queryClient = useQueryClient();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['admin-report-queue'] });
    void queryClient.invalidateQueries({ queryKey: ['admin-verifications'] });
    void queryClient.invalidateQueries({ queryKey: ['profile'] });
  };

  const guard = (targetId: string) => {
    setError(null);
    setBusyId(targetId);
  };

  const onError = (fallback: string) => (err: unknown) => {
    setBusyId(null);
    setError(readableAdminError(err, fallback));
  };

  const onDone = () => {
    setBusyId(null);
    invalidate();
  };

  const listingStatusMutation = useMutation({
    mutationFn: (args: { reportId: string; status: ReportStatus }) =>
      setListingReportStatus(args.reportId, args.status),
    onSuccess: onDone,
    onError: onError('Couldn’t update that report.'),
  });

  const userStatusMutation = useMutation({
    mutationFn: (args: { reportId: string; status: ReportStatus }) =>
      setUserReportStatus(args.reportId, args.status),
    onSuccess: onDone,
    onError: onError('Couldn’t update that report.'),
  });

  const hideMutation = useMutation({
    mutationFn: (propertyId: string) => hideProperty(propertyId),
    onSuccess: onDone,
    onError: onError('Couldn’t hide that property.'),
  });

  const suspendMutation = useMutation({
    mutationFn: (args: { userId: string; suspended: boolean }) =>
      setUserSuspension(args.userId, args.suspended),
    onSuccess: onDone,
    onError: onError('Couldn’t update that account.'),
  });

  const reviewMutation = useMutation({
    mutationFn: (args: {
      submissionId: string;
      outcome: 'approved' | 'rejected';
      note: string | null;
    }) => reviewVerification(args.submissionId, adminUserId as string, args.outcome, args.note),
    onSuccess: onDone,
    onError: onError('Couldn’t save that review.'),
  });

  return {
    busyId,
    error,
    clearError: () => setError(null),
    isBusy: (targetId: string) => busyId === targetId,
    setListingReportStatus: (reportId: string, status: ReportStatus) => {
      guard(reportId);
      listingStatusMutation.mutate({ reportId, status });
    },
    setUserReportStatus: (reportId: string, status: ReportStatus) => {
      guard(reportId);
      userStatusMutation.mutate({ reportId, status });
    },
    hideProperty: (propertyId: string) => {
      guard(`hide:${propertyId}`);
      hideMutation.mutate(propertyId);
    },
    setSuspension: (userId: string, suspended: boolean) => {
      guard(userId);
      suspendMutation.mutate({ userId, suspended });
    },
    reviewVerification: (
      submissionId: string,
      outcome: 'approved' | 'rejected',
      note: string | null,
    ) => {
      if (!adminUserId) return;
      guard(submissionId);
      reviewMutation.mutate({ submissionId, outcome, note });
    },
  };
}
