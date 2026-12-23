// Trust & safety domain types (Phase 5). Mirrors the Phase 5 migration.

export type ReportStatus =
  | 'submitted'
  | 'under_review'
  | 'action_required'
  | 'resolved'
  | 'dismissed';

export type UserReportCategory =
  | 'harassment'
  | 'spam'
  | 'inappropriate_messages'
  | 'fake_profile'
  | 'scam'
  | 'other';

export interface UserReport {
  id: string;
  reporterId: string;
  reportedUserId: string;
  connectionId: string | null;
  category: UserReportCategory;
  details: string | null;
  status: ReportStatus;
  createdAt: string;
}

export interface UserBlock {
  blockerId: string;
  blockedId: string;
  reason: string | null;
  createdAt: string;
}

export interface BlockedPerson extends UserBlock {
  displayName: string | null;
  avatarUrl: string | null;
}

export type VerificationDocKind =
  | 'passport'
  | 'drivers_license'
  | 'aadhaar'
  | 'other_id';

export type VerificationStatus = 'pending' | 'approved' | 'rejected';

export interface VerificationSubmission {
  id: string;
  userId: string;
  docKind: VerificationDocKind;
  storagePath: string;
  status: VerificationStatus;
  reviewNote: string | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
  createdAt: string;
}
