import { BACKEND_NOT_CONFIGURED_MESSAGE, isSupabaseConfigured } from '@/constants/config';
import type {
  BlockedPerson,
  UserBlock,
  UserReport,
  UserReportCategory,
  VerificationDocKind,
  VerificationSubmission,
} from '@/features/trust/trustTypes';

import { getSupabaseClient } from './supabase';

function requireClient() {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error(BACKEND_NOT_CONFIGURED_MESSAGE);
  return supabase;
}

/** User-facing copy for trust failures — never raw DB errors. */
export function readableTrustError(error: unknown, fallback: string): string {
  const message = error instanceof Error ? error.message : '';
  if (message.includes('user_blocks_pkey') || message.includes('duplicate key')) {
    return 'You’ve already blocked this person.';
  }
  if (message.includes('verification_submissions_one_pending_idx')) {
    return 'You already have a verification pending review.';
  }
  if (message.includes('violates row-level security') || message.includes('permission denied')) {
    return 'That action isn’t available right now.';
  }
  if (message.includes(BACKEND_NOT_CONFIGURED_MESSAGE)) return BACKEND_NOT_CONFIGURED_MESSAGE;
  return fallback;
}

// --- Blocking ---------------------------------------------------------------------

interface BlockRow {
  blocker_id: string;
  blocked_id: string;
  reason: string | null;
  created_at: string;
}

function blockFromRow(row: BlockRow): UserBlock {
  return {
    blockerId: row.blocker_id,
    blockedId: row.blocked_id,
    reason: row.reason,
    createdAt: row.created_at,
  };
}

export async function fetchMyBlocks(userId: string): Promise<BlockedPerson[]> {
  if (!isSupabaseConfigured) return [];
  const supabase = requireClient();
  const { data, error } = await supabase
    .from('user_blocks')
    .select('*')
    .eq('blocker_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  const blocks = ((data ?? []) as unknown as BlockRow[]).map(blockFromRow);
  if (blocks.length === 0) return [];

  const { data: profileData, error: profileError } = await supabase
    .from('profiles')
    .select('id, full_name, avatar_url')
    .in('id', blocks.map((block) => block.blockedId));
  if (profileError) throw new Error(profileError.message);
  const profilesById = new Map(
    ((profileData ?? []) as unknown as { id: string; full_name: string | null; avatar_url: string | null }[]).map(
      (row) => [row.id, row],
    ),
  );
  return blocks.map((block) => ({
    ...block,
    displayName: profilesById.get(block.blockedId)?.full_name ?? null,
    avatarUrl: profilesById.get(block.blockedId)?.avatar_url ?? null,
  }));
}

export async function fetchBlockedIds(userId: string): Promise<Set<string>> {
  if (!isSupabaseConfigured) return new Set();
  const supabase = requireClient();
  const { data, error } = await supabase
    .from('user_blocks')
    .select('blocked_id')
    .eq('blocker_id', userId);
  if (error) throw new Error(error.message);
  return new Set(((data ?? []) as unknown as { blocked_id: string }[]).map((row) => row.blocked_id));
}

/**
 * Blocks a user and severs any connection with them. The block row is
 * the safety-critical write; deleting the connection is best-effort —
 * even if it fails, RLS now forbids new requests/messages/invites
 * between the pair (and the UI hides the chat).
 */
export async function blockUser(
  blockerId: string,
  blockedId: string,
  reason: string | null = null,
): Promise<void> {
  const supabase = requireClient();
  const { error } = await supabase
    .from('user_blocks')
    .insert({ blocker_id: blockerId, blocked_id: blockedId, reason });
  if (error) throw new Error(error.message);
  // Sever the pairing (both directions) so chats/requests disappear.
  await supabase
    .from('roommate_connections')
    .delete()
    .or(
      `requester_id.eq.${blockerId},addressee_id.eq.${blockerId}`,
    )
    .or(
      `requester_id.eq.${blockedId},addressee_id.eq.${blockedId}`,
    )
    .then(
      () => undefined,
      () => undefined,
    );
}

export async function unblockUser(blockerId: string, blockedId: string): Promise<void> {
  const supabase = requireClient();
  const { error } = await supabase
    .from('user_blocks')
    .delete()
    .eq('blocker_id', blockerId)
    .eq('blocked_id', blockedId);
  if (error) throw new Error(error.message);
}

// --- User reports -----------------------------------------------------------------

export async function reportUser(input: {
  reporterId: string;
  reportedUserId: string;
  category: UserReportCategory;
  details: string | null;
  connectionId: string | null;
}): Promise<UserReport> {
  const supabase = requireClient();
  const { data, error } = await supabase
    .from('user_reports')
    .insert({
      reporter_id: input.reporterId,
      reported_user_id: input.reportedUserId,
      category: input.category,
      details: input.details,
      connection_id: input.connectionId,
    })
    .select()
    .single();
  if (error) throw new Error(error.message);
  const row = data as unknown as {
    id: string;
    reporter_id: string;
    reported_user_id: string;
    connection_id: string | null;
    category: UserReportCategory;
    details: string | null;
    status: UserReport['status'];
    created_at: string;
  };
  return {
    id: row.id,
    reporterId: row.reporter_id,
    reportedUserId: row.reported_user_id,
    connectionId: row.connection_id,
    category: row.category,
    details: row.details,
    status: row.status,
    createdAt: row.created_at,
  };
}

// --- Identity verification --------------------------------------------------------

interface VerificationRow {
  id: string;
  user_id: string;
  doc_kind: VerificationDocKind;
  storage_path: string;
  status: VerificationSubmission['status'];
  review_note: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
}

function verificationFromRow(row: VerificationRow): VerificationSubmission {
  return {
    id: row.id,
    userId: row.user_id,
    docKind: row.doc_kind,
    storagePath: row.storage_path,
    status: row.status,
    reviewNote: row.review_note,
    reviewedBy: row.reviewed_by,
    reviewedAt: row.reviewed_at,
    createdAt: row.created_at,
  };
}

export async function fetchMyLatestVerification(
  userId: string,
): Promise<VerificationSubmission | null> {
  if (!isSupabaseConfigured) return null;
  const supabase = requireClient();
  const { data, error } = await supabase
    .from('verification_submissions')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data ? verificationFromRow(data as unknown as VerificationRow) : null;
}

/**
 * Uploads an ID photo to the private `verification-docs` bucket under
 * the owner's folder, then queues the submission for admin review.
 * The document is never made public; admins view it via short-lived
 * signed URLs during review.
 */
export async function submitVerification(
  userId: string,
  docKind: VerificationDocKind,
  localUri: string,
): Promise<VerificationSubmission> {
  const supabase = requireClient();
  const extensionMatch = localUri.split('?')[0]?.match(/\.([a-zA-Z0-9]+)$/);
  const extension = (extensionMatch?.[1] ?? 'jpg').toLowerCase();
  const contentType =
    extension === 'png'
      ? 'image/png'
      : extension === 'webp'
        ? 'image/webp'
        : 'image/jpeg';
  const storagePath = `${userId}/${Date.now()}.${extension}`;
  const response = await fetch(localUri);
  const blob = await response.blob();
  const { error: uploadError } = await supabase.storage
    .from('verification-docs')
    .upload(storagePath, blob, { contentType, upsert: false });
  if (uploadError) throw new Error(uploadError.message);

  const { data, error } = await supabase
    .from('verification_submissions')
    .insert({ user_id: userId, doc_kind: docKind, storage_path: storagePath })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return verificationFromRow(data as unknown as VerificationRow);
}

// --- Account data export + deletion ----------------------------------------------

/**
 * Gathers the user's own data into a JSON string (download/share from
 * Settings). Bounded and honest: profile, preferences, lifestyle,
 * connections, messages sent, blocks, notifications, reports filed,
 * verification submissions (paths, not documents), saved homes, and
 * group memberships.
 */
export async function exportMyData(userId: string): Promise<string> {
  const supabase = requireClient();
  const [
    profileResult,
    preferencesResult,
    lifestyleResult,
    connectionsResult,
    messagesResult,
    blocksResult,
    notificationsResult,
    reportsResult,
    verificationsResult,
    savedResult,
    membershipsResult,
  ] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
    supabase.from('user_preferences').select('*').eq('user_id', userId).maybeSingle(),
    supabase.from('lifestyle_profiles').select('*').eq('user_id', userId).maybeSingle(),
    supabase
      .from('roommate_connections')
      .select('*')
      .or(`requester_id.eq.${userId},addressee_id.eq.${userId}`)
      .limit(500),
    supabase
      .from('roommate_messages')
      .select('*')
      .eq('sender_id', userId)
      .limit(2000),
    supabase.from('user_blocks').select('*').eq('blocker_id', userId),
    supabase.from('notifications').select('*').eq('user_id', userId).limit(500),
    supabase.from('user_reports').select('*').eq('reporter_id', userId).limit(200),
    supabase.from('verification_submissions').select('*').eq('user_id', userId).limit(20),
    supabase.from('saved_properties').select('*').eq('user_id', userId),
    supabase.from('group_members').select('*').eq('user_id', userId),
  ]);
  const results = [
    profileResult,
    preferencesResult,
    lifestyleResult,
    connectionsResult,
    messagesResult,
    blocksResult,
    notificationsResult,
    reportsResult,
    verificationsResult,
    savedResult,
    membershipsResult,
  ];
  for (const result of results) {
    if (result.error) throw new Error(result.error.message);
  }
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      profile: profileResult.data ?? null,
      preferences: preferencesResult.data ?? null,
      lifestyleProfile: lifestyleResult.data ?? null,
      connections: connectionsResult.data ?? [],
      messagesSent: messagesResult.data ?? [],
      blocks: blocksResult.data ?? [],
      notifications: notificationsResult.data ?? [],
      reportsFiled: reportsResult.data ?? [],
      verificationSubmissions: verificationsResult.data ?? [],
      savedProperties: savedResult.data ?? [],
      groupMemberships: membershipsResult.data ?? [],
    },
    null,
    2,
  );
}

/**
 * Deletes the account: best-effort removal of the user's storage
 * objects first, then the `delete_my_account()` RPC removes the auth
 * user (all public rows cascade). Caller must sign out afterwards.
 */
export async function deleteMyAccount(userId: string): Promise<void> {
  const supabase = requireClient();
  for (const bucket of ['avatars', 'property-images', 'verification-docs'] as const) {
    try {
      const { data: files } = await supabase.storage.from(bucket).list(userId);
      const paths = (files ?? []).map((file) => `${userId}/${file.name}`);
      if (paths.length > 0) {
        await supabase.storage.from(bucket).remove(paths);
      }
    } catch {
      // Best effort: orphaned storage objects carry no personal data
      // surface beyond the account itself; the DB deletion is authoritative.
    }
  }
  const { error } = await supabase.rpc('delete_my_account');
  if (error) throw new Error(error.message);
}
