import type { ConnectionWithUser, RoommateConnection } from './roommateTypes';

export type CandidateConnectionState = 'none' | 'sent' | 'received' | 'connected';

export interface ConnectionLookup {
  state: CandidateConnectionState;
  connection: ConnectionWithUser | RoommateConnection | null;
}

/** Maps an arbitrary connection row into the lookup shape the UI needs. */
export function lookupConnection(
  candidateId: string,
  myUserId: string | null,
  connections: readonly (ConnectionWithUser | RoommateConnection)[],
): ConnectionLookup {
  if (!myUserId) return { state: 'none', connection: null };
  const found = connections.find(
    (connection) =>
      (connection.requesterId === myUserId && connection.addresseeId === candidateId) ||
      (connection.addresseeId === myUserId && connection.requesterId === candidateId),
  );
  if (!found) return { state: 'none', connection: null };
  if (found.status === 'accepted') return { state: 'connected', connection: found };
  return found.requesterId === myUserId
    ? { state: 'sent', connection: found }
    : { state: 'received', connection: found };
}

export function scoreLabel(score: number): string {
  if (score >= 80) return 'Highly compatible';
  if (score >= 65) return 'Compatible';
  if (score >= 50) return 'Some overlap';
  return 'Low overlap';
}
