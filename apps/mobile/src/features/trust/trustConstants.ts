import type {
  ReportStatus,
  UserReportCategory,
  VerificationDocKind,
} from './trustTypes';

export const USER_REPORT_CATEGORIES: { key: UserReportCategory; label: string }[] = [
  { key: 'harassment', label: 'Harassment or threats' },
  { key: 'spam', label: 'Spam' },
  { key: 'inappropriate_messages', label: 'Inappropriate messages' },
  { key: 'fake_profile', label: 'Fake profile' },
  { key: 'scam', label: 'Scam or fraud' },
  { key: 'other', label: 'Something else' },
];

export const VERIFICATION_DOC_KINDS: { key: VerificationDocKind; label: string }[] = [
  { key: 'passport', label: 'Passport' },
  { key: 'drivers_license', label: 'Driving licence' },
  { key: 'aadhaar', label: 'Aadhaar card' },
  { key: 'other_id', label: 'Other government ID' },
];

export const REPORT_STATUS_LABELS: Record<ReportStatus, string> = {
  submitted: 'Submitted',
  under_review: 'Under review',
  action_required: 'Action required',
  resolved: 'Resolved',
  dismissed: 'Dismissed',
};

export function userReportCategoryLabel(category: string): string {
  return USER_REPORT_CATEGORIES.find((option) => option.key === category)?.label ?? category;
}

export function verificationDocKindLabel(kind: string): string {
  return VERIFICATION_DOC_KINDS.find((option) => option.key === kind)?.label ?? kind;
}
