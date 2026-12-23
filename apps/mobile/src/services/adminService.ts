import { BACKEND_NOT_CONFIGURED_MESSAGE, isSupabaseConfigured } from '@/constants/config';
import type { ListingReport } from '@/features/admin/reportQueue';
import type {
  ReportStatus,
  UserReport,
  VerificationSubmission,
} from '@/features/trust/trustTypes';

import { getSupabaseClient } from './supabase';

function requireClient() {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error(BACKEND_NOT_CONFIGURED_MESSAGE);
  return supabase;
}

export function readableAdminError(error: unknown, fallback: string): string {
  const message = error instanceof Error ? error.message : '';
  if (message.includes('violates row-level security') || message.includes('permission denied')) {
    return 'Admin access required — this action was refused by the server.';
  }
  if (message.includes(BACKEND_NOT_CONFIGURED_MESSAGE)) return BACKEND_NOT_CONFIGURED_MESSAGE;
  return fallback;
}

interface ListingReportRow {
  id: string;
  reporter_id: string;
  property_id: string;
  owner_id: string;
  category: string;
  description: string | null;
  status: ReportStatus;
  created_at: string;
}

interface UserReportRow {
  id: string;
  reporter_id: string;
  reported_user_id: string;
  connection_id: string | null;
  category: UserReport['category'];
  details: string | null;
  status: ReportStatus;
  created_at: string;
}

export interface AdminReportData {
  listings: ListingReport[];
  users: UserReport[];
  /** property_id -> title, best-effort for queue display. */
  propertyTitles: Record<string, string>;
  /** user_id -> full name, best-effort for queue display. */
  userNames: Record<string, string>;
}

export async function fetchAdminReports(): Promise<AdminReportData> {
  if (!isSupabaseConfigured) return { listings: [], users: [], propertyTitles: {}, userNames: {} };
  const supabase = requireClient();
  const [{ data: listingData, error: listingError }, { data: userData, error: userError }] =
    await Promise.all([
      supabase
        .from('listing_reports')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100),
      supabase
        .from('user_reports')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100),
    ]);
  if (listingError) throw new Error(listingError.message);
  if (userError) throw new Error(userError.message);

  const listings: ListingReport[] = ((listingData ?? []) as unknown as ListingReportRow[]).map(
    (row) => ({
      id: row.id,
      reporterId: row.reporter_id,
      propertyId: row.property_id,
      ownerId: row.owner_id,
      category: row.category,
      description: row.description,
      status: row.status,
      createdAt: row.created_at,
    }),
  );
  const users: UserReport[] = ((userData ?? []) as unknown as UserReportRow[]).map((row) => ({
    id: row.id,
    reporterId: row.reporter_id,
    reportedUserId: row.reported_user_id,
    connectionId: row.connection_id,
    category: row.category,
    details: row.details,
    status: row.status,
    createdAt: row.created_at,
  }));

  const propertyTitles: Record<string, string> = {};
  const propertyIds = [...new Set(listings.map((report) => report.propertyId))];
  if (propertyIds.length > 0) {
    const { data: propertyData } = await supabase
      .from('properties')
      .select('id, title')
      .in('id', propertyIds);
    for (const row of (propertyData ?? []) as unknown as { id: string; title: string }[]) {
      propertyTitles[row.id] = row.title;
    }
  }
  const userNames: Record<string, string> = {};
  const userIds = [
    ...new Set([
      ...users.map((report) => report.reportedUserId),
      ...users.map((report) => report.reporterId),
      ...listings.map((report) => report.reporterId),
    ]),
  ];
  if (userIds.length > 0) {
    const { data: profileData } = await supabase
      .from('profiles')
      .select('id, full_name')
      .in('id', userIds);
    for (const row of (profileData ?? []) as unknown as { id: string; full_name: string | null }[]) {
      if (row.full_name) userNames[row.id] = row.full_name;
    }
  }
  return { listings, users, propertyTitles, userNames };
}

export async function setListingReportStatus(
  reportId: string,
  status: ReportStatus,
): Promise<void> {
  const supabase = requireClient();
  const { error } = await supabase
    .from('listing_reports')
    .update({ status })
    .eq('id', reportId);
  if (error) throw new Error(error.message);
}

export async function setUserReportStatus(
  reportId: string,
  status: ReportStatus,
): Promise<void> {
  const supabase = requireClient();
  const { error } = await supabase.from('user_reports').update({ status }).eq('id', reportId);
  if (error) throw new Error(error.message);
}

/** Moderation action: hide a reported property (status -> archived). */
export async function hideProperty(propertyId: string): Promise<void> {
  const supabase = requireClient();
  const { error } = await supabase
    .from('properties')
    .update({ status: 'archived' })
    .eq('id', propertyId);
  if (error) throw new Error(error.message);
}

/** Suspends (now) or reinstates (null) a user account. */
export async function setUserSuspension(userId: string, suspended: boolean): Promise<void> {
  const supabase = requireClient();
  const { error } = await supabase
    .from('profiles')
    .update({ suspended_at: suspended ? new Date().toISOString() : null })
    .eq('id', userId);
  if (error) throw new Error(error.message);
}

interface VerificationRow {
  id: string;
  user_id: string;
  doc_kind: VerificationSubmission['docKind'];
  storage_path: string;
  status: VerificationSubmission['status'];
  review_note: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export interface PendingVerification extends VerificationSubmission {
  displayName: string | null;
}

export async function fetchPendingVerifications(): Promise<PendingVerification[]> {
  if (!isSupabaseConfigured) return [];
  const supabase = requireClient();
  const { data, error } = await supabase
    .from('verification_submissions')
    .select('*')
    .eq('status', 'pending')
    .order('created_at', { ascending: true })
    .limit(50);
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as unknown as VerificationRow[];
  if (rows.length === 0) return [];

  const { data: profileData } = await supabase
    .from('profiles')
    .select('id, full_name')
    .in('id', rows.map((row) => row.user_id));
  const names = new Map(
    ((profileData ?? []) as unknown as { id: string; full_name: string | null }[]).map((row) => [
      row.id,
      row.full_name,
    ]),
  );
  return rows.map((row) => ({
    id: row.id,
    userId: row.user_id,
    docKind: row.doc_kind,
    storagePath: row.storage_path,
    status: row.status,
    reviewNote: row.review_note,
    reviewedBy: row.reviewed_by,
    reviewedAt: row.reviewed_at,
    createdAt: row.created_at,
    displayName: names.get(row.user_id) ?? null,
  }));
}

export async function reviewVerification(
  submissionId: string,
  adminUserId: string,
  outcome: 'approved' | 'rejected',
  note: string | null,
): Promise<void> {
  const supabase = requireClient();
  const { error } = await supabase
    .from('verification_submissions')
    .update({
      status: outcome,
      review_note: note,
      reviewed_by: adminUserId,
      reviewed_at: new Date().toISOString(),
    })
    .eq('id', submissionId);
  if (error) throw new Error(error.message);
}

/** Short-lived signed URL for an admin to view a submitted ID document. */
export async function getVerificationImageUrl(storagePath: string): Promise<string | null> {
  if (!isSupabaseConfigured) return null;
  const supabase = requireClient();
  const { data, error } = await supabase.storage
    .from('verification-docs')
    .createSignedUrl(storagePath, 600);
  if (error) return null;
  return data?.signedUrl ?? null;
}
