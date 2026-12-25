import { BACKEND_NOT_CONFIGURED_MESSAGE, isSupabaseConfigured } from '@/constants/config';
import { getDemoRoommate } from '@/demo/demoData';
import type {
  ConnectionWithUser,
  LifestyleAnswers,
  LifestyleProfile,
  RoommateCandidate,
  RoommateConnection,
  RoommateMessage,
} from '@/features/roommates/roommateTypes';

import { getSupabaseClient } from './supabase';

function requireClient() {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error(BACKEND_NOT_CONFIGURED_MESSAGE);
  return supabase;
}

/** User-facing copy for service failures — never raw DB errors. */
export function readableRoommateError(error: unknown, fallback: string): string {
  const message = error instanceof Error ? error.message : '';
  if (message.includes('roommate_connections_pair_idx') || message.includes('duplicate key')) {
    return 'You already have a connection request with this person.';
  }
  if (message.includes('violates row-level security') || message.includes('permission denied')) {
    return 'That action isn’t available — connections need mutual acceptance, and blocked chats can’t continue.';
  }
  if (message.includes(BACKEND_NOT_CONFIGURED_MESSAGE)) return BACKEND_NOT_CONFIGURED_MESSAGE;
  return fallback;
}

export function emptyLifestyleAnswers(): LifestyleAnswers {
  return {
    sleepSchedule: null,
    wakeBucket: null,
    cleanliness: null,
    studyWorkStyle: null,
    foodHabit: null,
    cookingFrequency: null,
    smoking: null,
    drinking: null,
    guestsFrequency: null,
    socialStyle: null,
    noiseTolerance: null,
    sharingComfort: null,
    hasPets: null,
    petAllergy: null,
    occupation: null,
  };
}

interface LifestyleRow {
  user_id: string;
  sleep_schedule: string | null;
  wake_bucket: string | null;
  cleanliness: number | null;
  study_work_style: string | null;
  food_habit: string | null;
  cooking_frequency: string | null;
  smoking: string | null;
  drinking: string | null;
  guests_frequency: string | null;
  social_style: string | null;
  noise_tolerance: number | null;
  sharing_comfort: string | null;
  has_pets: boolean | null;
  pet_allergy: boolean | null;
  occupation: string | null;
  intro: string | null;
  show_in_discovery: boolean;
  created_at: string;
  updated_at: string;
}

function answersFromRow(row: LifestyleRow): LifestyleAnswers {
  return {
    sleepSchedule: row.sleep_schedule,
    wakeBucket: row.wake_bucket,
    cleanliness: row.cleanliness,
    studyWorkStyle: row.study_work_style,
    foodHabit: row.food_habit,
    cookingFrequency: row.cooking_frequency,
    smoking: row.smoking,
    drinking: row.drinking,
    guestsFrequency: row.guests_frequency,
    socialStyle: row.social_style,
    noiseTolerance: row.noise_tolerance,
    sharingComfort: row.sharing_comfort,
    hasPets: row.has_pets,
    petAllergy: row.pet_allergy,
    occupation: row.occupation,
  };
}

function rowFromAnswers(userId: string, answers: LifestyleAnswers, showInDiscovery: boolean, intro: string | null) {
  return {
    user_id: userId,
    sleep_schedule: answers.sleepSchedule,
    wake_bucket: answers.wakeBucket,
    cleanliness: answers.cleanliness,
    study_work_style: answers.studyWorkStyle,
    food_habit: answers.foodHabit,
    cooking_frequency: answers.cookingFrequency,
    smoking: answers.smoking,
    drinking: answers.drinking,
    guests_frequency: answers.guestsFrequency,
    social_style: answers.socialStyle,
    noise_tolerance: answers.noiseTolerance,
    sharing_comfort: answers.sharingComfort,
    has_pets: answers.hasPets,
    pet_allergy: answers.petAllergy,
    occupation: answers.occupation,
    intro,
    show_in_discovery: showInDiscovery,
  };
}

function profileFromRow(row: LifestyleRow): LifestyleProfile {
  return {
    ...answersFromRow(row),
    userId: row.user_id,
    showInDiscovery: row.show_in_discovery,
    intro: row.intro,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

interface ProfileBasicsRow {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  city: string | null;
  id_verified: boolean | null;
}

interface PrefsRow {
  user_id: string;
  preferred_city: string | null;
  preferred_locality: string | null;
  budget_min_monthly: number | string | null;
  budget_max_monthly: number | string | null;
  move_in_period: string | null;
  accommodation_type: string | null;
}

function numOrNull(value: number | string | null): number | null {
  if (value == null) return null;
  const parsed = typeof value === 'string' ? Number(value) : value;
  return Number.isFinite(parsed) ? parsed : null;
}

async function fetchBasics(ids: string[]) {
  const supabase = requireClient();
  const unique = [...new Set(ids)];
  if (unique.length === 0) {
    return { profiles: new Map<string, ProfileBasicsRow>(), prefs: new Map<string, PrefsRow>() };
  }
  const [{ data: profileData, error: profileError }, { data: prefData, error: prefError }] =
    await Promise.all([
      supabase.from('profiles').select('id, full_name, avatar_url, city, id_verified').in('id', unique),
      supabase
        .from('user_preferences')
        .select('user_id, preferred_city, preferred_locality, budget_min_monthly, budget_max_monthly, move_in_period, accommodation_type')
        .in('user_id', unique),
    ]);
  if (profileError) throw new Error(profileError.message);
  if (prefError) throw new Error(prefError.message);
  const profiles = new Map<string, ProfileBasicsRow>();
  for (const row of (profileData ?? []) as unknown as ProfileBasicsRow[]) profiles.set(row.id, row);
  const prefs = new Map<string, PrefsRow>();
  for (const row of (prefData ?? []) as unknown as PrefsRow[]) prefs.set(row.user_id, row);
  return { profiles, prefs };
}

function toCandidate(
  row: LifestyleRow,
  profiles: Map<string, ProfileBasicsRow>,
  prefs: Map<string, PrefsRow>,
): RoommateCandidate {
  const profile = profiles.get(row.user_id);
  const pref = prefs.get(row.user_id);
  const answers = answersFromRow(row);
  return {
    userId: row.user_id,
    idVerified: profile?.id_verified ?? false,
    displayName: profile?.full_name ?? null,
    avatarUrl: profile?.avatar_url ?? null,
    city: profile?.city ?? pref?.preferred_city ?? null,
    preferredLocality: pref?.preferred_locality ?? null,
    moveInPeriod: pref?.move_in_period ?? null,
    accommodationType: pref?.accommodation_type ?? null,
    intro: row.intro,
    showInDiscovery: row.show_in_discovery,
    inputs: {
      lifestyle: answers,
      budgetMinMonthly: numOrNull(pref?.budget_min_monthly ?? null),
      budgetMaxMonthly: numOrNull(pref?.budget_max_monthly ?? null),
      preferredCity: pref?.preferred_city ?? profile?.city ?? null,
    },
  };
}

// --- Lifestyle profile ---------------------------------------------------------

export async function fetchMyLifestyle(userId: string): Promise<LifestyleProfile | null> {
  if (!isSupabaseConfigured) return null;
  const supabase = requireClient();
  const { data, error } = await supabase
    .from('lifestyle_profiles')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data ? profileFromRow(data as unknown as LifestyleRow) : null;
}

export async function upsertMyLifestyle(input: {
  userId: string;
  answers: LifestyleAnswers;
  showInDiscovery: boolean;
  intro: string | null;
}): Promise<LifestyleProfile> {
  const supabase = requireClient();
  const { data, error } = await supabase
    .from('lifestyle_profiles')
    .upsert(rowFromAnswers(input.userId, input.answers, input.showInDiscovery, input.intro), {
      onConflict: 'user_id',
    })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return profileFromRow(data as unknown as LifestyleRow);
}

// --- Discovery -------------------------------------------------------------------

export async function fetchDiscoveryCandidates(myUserId: string): Promise<RoommateCandidate[]> {
  if (!isSupabaseConfigured) return [];
  const supabase = requireClient();
  const { data, error } = await supabase
    .from('lifestyle_profiles')
    .select('*')
    .eq('show_in_discovery', true)
    .neq('user_id', myUserId)
    .order('updated_at', { ascending: false })
    .limit(60);
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as unknown as LifestyleRow[];
  if (rows.length === 0) return [];
  const { profiles, prefs } = await fetchBasics(rows.map((row) => row.user_id));
  return rows.map((row) => toCandidate(row, profiles, prefs));
}

export async function fetchCandidateById(userId: string): Promise<RoommateCandidate | null> {
  const demo = getDemoRoommate(userId);
  if (demo) return demo;
  if (!isSupabaseConfigured) return null;
  const supabase = requireClient();
  const { data, error } = await supabase
    .from('lifestyle_profiles')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  const row = data as unknown as LifestyleRow;
  const { profiles, prefs } = await fetchBasics([userId]);
  return toCandidate(row, profiles, prefs);
}

// --- Connections -------------------------------------------------------------------

interface ConnectionRow {
  id: string;
  requester_id: string;
  addressee_id: string;
  status: 'pending' | 'accepted';
  created_at: string;
  responded_at: string | null;
}

function toConnection(row: ConnectionRow): RoommateConnection {
  return {
    id: row.id,
    requesterId: row.requester_id,
    addresseeId: row.addressee_id,
    status: row.status,
    createdAt: row.created_at,
    respondedAt: row.responded_at,
  };
}

export async function fetchConnections(myUserId: string): Promise<ConnectionWithUser[]> {
  if (!isSupabaseConfigured) return [];
  const supabase = requireClient();
  const { data, error } = await supabase
    .from('roommate_connections')
    .select('*')
    .or(`requester_id.eq.${myUserId},addressee_id.eq.${myUserId}`)
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  const rows = ((data ?? []) as unknown as ConnectionRow[]).map(toConnection);
  if (rows.length === 0) return [];

  const otherIds = rows.map((row) =>
    row.requesterId === myUserId ? row.addresseeId : row.requesterId,
  );
  const { profiles } = await fetchBasics(otherIds);

  // Unread counts for accepted connections (bounded by inbox size).
  const unread = new Map<string, number>();
  const acceptedIds = rows.filter((row) => row.status === 'accepted').map((row) => row.id);
  if (acceptedIds.length > 0) {
    const { data: msgData, error: msgError } = await supabase
      .from('roommate_messages')
      .select('connection_id')
      .in('connection_id', acceptedIds)
      .neq('sender_id', myUserId)
      .is('read_at', null);
    if (msgError) throw new Error(msgError.message);
    for (const msg of (msgData ?? []) as unknown as { connection_id: string }[]) {
      unread.set(msg.connection_id, (unread.get(msg.connection_id) ?? 0) + 1);
    }
  }

  return rows.map((row) => {
    const otherId = row.requesterId === myUserId ? row.addresseeId : row.requesterId;
    const profile = profiles.get(otherId);
    return {
      ...row,
      otherUserId: otherId,
      otherDisplayName: profile?.full_name ?? null,
      otherAvatarUrl: profile?.avatar_url ?? null,
      otherCity: profile?.city ?? null,
      unreadCount: unread.get(row.id) ?? 0,
    };
  });
}

export async function sendConnectionRequest(
  requesterId: string,
  addresseeId: string,
): Promise<RoommateConnection> {
  const supabase = requireClient();
  const { data, error } = await supabase
    .from('roommate_connections')
    .insert({ requester_id: requesterId, addressee_id: addresseeId, status: 'pending' })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return toConnection(data as unknown as ConnectionRow);
}

export async function acceptConnection(connectionId: string): Promise<RoommateConnection> {
  const supabase = requireClient();
  const { data, error } = await supabase
    .from('roommate_connections')
    .update({ status: 'accepted', responded_at: new Date().toISOString() })
    .eq('id', connectionId)
    .select()
    .single();
  if (error) throw new Error(error.message);
  return toConnection(data as unknown as ConnectionRow);
}

/** Decline (pending) or remove (accepted) — deletes the pair row. */
export async function deleteConnection(connectionId: string): Promise<void> {
  const supabase = requireClient();
  const { error } = await supabase.from('roommate_connections').delete().eq('id', connectionId);
  if (error) throw new Error(error.message);
}

// --- Messages -------------------------------------------------------------------------

interface MessageRow {
  id: string;
  connection_id: string;
  sender_id: string;
  body: string;
  read_at: string | null;
  created_at: string;
}

function toMessage(row: MessageRow): RoommateMessage {
  return {
    id: row.id,
    connectionId: row.connection_id,
    senderId: row.sender_id,
    body: row.body,
    readAt: row.read_at,
    createdAt: row.created_at,
  };
}

export async function fetchMessages(connectionId: string, limit = 100): Promise<RoommateMessage[]> {
  if (!isSupabaseConfigured) return [];
  const supabase = requireClient();
  const { data, error } = await supabase
    .from('roommate_messages')
    .select('*')
    .eq('connection_id', connectionId)
    .order('created_at', { ascending: true })
    .limit(limit);
  if (error) throw new Error(error.message);
  return ((data ?? []) as unknown as MessageRow[]).map(toMessage);
}

export async function sendMessage(input: {
  connectionId: string;
  senderId: string;
  body: string;
}): Promise<RoommateMessage> {
  const supabase = requireClient();
  const { data, error } = await supabase
    .from('roommate_messages')
    .insert({
      connection_id: input.connectionId,
      sender_id: input.senderId,
      body: input.body.trim(),
    })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return toMessage(data as unknown as MessageRow);
}

export async function markMessagesRead(connectionId: string, myUserId: string): Promise<void> {
  const supabase = requireClient();
  const { error } = await supabase
    .from('roommate_messages')
    .update({ read_at: new Date().toISOString() })
    .eq('connection_id', connectionId)
    .neq('sender_id', myUserId)
    .is('read_at', null);
  if (error) throw new Error(error.message);
}

/**
 * Subscribes to new messages in one connection via Supabase Realtime.
 * Returns an unsubscribe function. Callers also poll via react-query
 * as a safety net (e.g. backgrounded sockets).
 */
export function subscribeToMessages(
  connectionId: string,
  onMessage: (message: RoommateMessage) => void,
): () => void {
  const supabase = getSupabaseClient();
  if (!supabase) return () => undefined;
  const channel = supabase
    .channel(`roommate-chat-${connectionId}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'roommate_messages',
        filter: `connection_id=eq.${connectionId}`,
      },
      (payload) => {
        const row = payload.new as unknown as MessageRow;
        if (row && row.id) onMessage(toMessage(row));
      },
    )
    .subscribe();
  return () => {
    void supabase.removeChannel(channel);
  };
}
