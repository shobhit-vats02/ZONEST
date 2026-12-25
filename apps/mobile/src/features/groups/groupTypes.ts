// Group housing domain types. Mirrors the Phase 4 migration tables.

import type { CompatibilityInputs } from '@/features/roommates/roommateTypes';

export interface HousingGroup {
  id: string;
  /** Client-only source marker; demo groups are never persisted. */
  isDemo?: true;
  name: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface GroupMember {
  groupId: string;
  userId: string;
  isDemo?: true;
  age?: number;
  role: 'admin' | 'member';
  joinedAt: string;
  // Joined display data (best-effort; group-mates can read these via RLS)
  displayName: string | null;
  avatarUrl: string | null;
  city: string | null;
  /** Phase 5: government-ID verification approved by an admin. */
  idVerified: boolean;
  inputs: CompatibilityInputs;
}

export interface GroupSummary extends HousingGroup {
  memberCount: number;
  myRole: 'admin' | 'member';
  pendingInvitationsForMe: number;
}

export type InvitationStatus = 'pending' | 'accepted' | 'declined';

export interface GroupInvitation {
  id: string;
  groupId: string;
  inviterId: string;
  inviteeId: string;
  status: InvitationStatus;
  createdAt: string;
  respondedAt: string | null;
}

export type GroupVote = 'approve' | 'pass';

export interface ShortlistEntry {
  groupId: string;
  propertyId: string;
  addedBy: string;
  createdAt: string;
}

export interface VoteTally {
  approve: number;
  pass: number;
  totalVotes: number;
  myVote: GroupVote | null;
}

export type ProposalResponse = 'going' | 'cant_go';

export interface GroupVisitProposal {
  id: string;
  groupId: string;
  propertyId: string;
  proposedBy: string;
  requestedDate: string;
  startTime: string;
  endTime: string;
  note: string | null;
  status: 'proposed' | 'cancelled';
  createdAt: string;
}

export interface ProposalWithResponses extends GroupVisitProposal {
  responses: { userId: string; response: ProposalResponse }[];
  goingCount: number;
  cantGoCount: number;
  myResponse: ProposalResponse | null;
  /** Best-effort property title for display; null when the property is gone. */
  propertyTitle: string | null;
}
