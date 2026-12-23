import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { trackEvent } from '@/services/analyticsService';
import {
  acceptConnection,
  deleteConnection,
  readableRoommateError,
  sendConnectionRequest,
} from '@/services/roommateService';

/**
 * Shared connection mutations for discovery, candidate detail, and the
 * connections inbox. Tracks which target is busy and surfaces a
 * readable error string; successful actions invalidate every
 * connection-derived query.
 */
export function useConnectionActions(userId: string | null) {
  const queryClient = useQueryClient();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['roommate-connections', userId] });
    void queryClient.invalidateQueries({ queryKey: ['roommate-candidates', userId] });
    void queryClient.invalidateQueries({ queryKey: ['roommate-candidate'] });
  };

  const guard = (targetId: string) => {
    setError(null);
    setBusyId(targetId);
  };

  const onError = (fallback: string) => (err: unknown) => {
    setBusyId(null);
    setError(readableRoommateError(err, fallback));
  };

  const onDone = () => {
    setBusyId(null);
    invalidate();
  };

  const sendMutation = useMutation({
    mutationFn: (addresseeId: string) => sendConnectionRequest(userId as string, addresseeId),
    onSuccess: onDone,
    onError: onError('Couldn’t send that connection request.'),
  });

  const acceptMutation = useMutation({
    mutationFn: (connectionId: string) => acceptConnection(connectionId),
    onSuccess: () => {
      trackEvent('connection_accepted', userId);
      onDone();
    },
    onError: onError('Couldn’t accept that request.'),
  });

  const deleteMutation = useMutation({
    mutationFn: (connectionId: string) => deleteConnection(connectionId),
    onSuccess: onDone,
    onError: onError('Couldn’t update that connection.'),
  });

  return {
    busyId,
    error,
    clearError: () => setError(null),
    send: (addresseeId: string) => {
      if (!userId) return;
      guard(addresseeId);
      sendMutation.mutate(addresseeId);
    },
    accept: (connectionId: string) => {
      guard(connectionId);
      acceptMutation.mutate(connectionId);
    },
    remove: (connectionId: string) => {
      guard(connectionId);
      deleteMutation.mutate(connectionId);
    },
    isBusy: (targetId: string) => busyId === targetId,
  };
}
