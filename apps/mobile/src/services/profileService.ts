import type { User } from '@supabase/supabase-js';

import type {
  Profile,
  ProfileUpdate,
  UserPreferences,
  UserPreferencesUpdate,
} from '@/types/database';

import { getSupabaseClient } from './supabase';

const PROFILE_REQUEST_TIMEOUT_MS = 12_000;

function toError(error: { message: string }): Error {
  return new Error(error.message);
}

async function withProfileRequestTimeout<T>(
  request: (signal: AbortSignal) => PromiseLike<T>,
): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), PROFILE_REQUEST_TIMEOUT_MS);
  try {
    return await request(controller.signal);
  } catch (error) {
    if (controller.signal.aborted) {
      throw new Error('The profile request timed out. Check your connection and try again.');
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

/** Creates the profile row on first sign-in without overwriting existing profile data. */
export async function ensureProfile(user: User): Promise<Profile | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;
  const metadataName =
    typeof user.user_metadata?.full_name === 'string'
      ? user.user_metadata.full_name
      : null;
  const { error } = await withProfileRequestTimeout((signal) =>
    supabase
      .from('profiles')
      .upsert(
        {
          id: user.id,
          email: user.email ?? '',
          ...(metadataName ? { full_name: metadataName } : {}),
        },
        { onConflict: 'id', ignoreDuplicates: true },
      )
      .abortSignal(signal),
  );
  if (error) throw toError(error);
  return fetchProfile(user.id);
}

export async function fetchProfile(userId: string): Promise<Profile | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;
  const { data, error } = await withProfileRequestTimeout((signal) =>
    supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .abortSignal(signal)
      .maybeSingle(),
  );
  if (error) throw toError(error);
  return (data as Profile | null) ?? null;
}

export async function updateProfile(
  userId: string,
  patch: ProfileUpdate,
): Promise<Profile> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Backend is not configured.');
  const { data, error } = await withProfileRequestTimeout((signal) =>
    supabase
      .from('profiles')
      .update(patch)
      .eq('id', userId)
      .abortSignal(signal)
      .select()
      .single(),
  );
  if (error) throw toError(error);
  return data as Profile;
}

export async function fetchUserPreferences(
  userId: string,
): Promise<UserPreferences | null> {
  const supabase = getSupabaseClient();
  if (!supabase) return null;
  const { data, error } = await withProfileRequestTimeout((signal) =>
    supabase
      .from('user_preferences')
      .select('*')
      .eq('user_id', userId)
      .abortSignal(signal)
      .maybeSingle(),
  );
  if (error) throw toError(error);
  return (data as UserPreferences | null) ?? null;
}

export async function upsertUserPreferences(
  userId: string,
  patch: UserPreferencesUpdate,
): Promise<UserPreferences> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Backend is not configured.');
  const { data, error } = await withProfileRequestTimeout((signal) =>
    supabase
      .from('user_preferences')
      .upsert({ user_id: userId, ...patch }, { onConflict: 'user_id' })
      .abortSignal(signal)
      .select()
      .single(),
  );
  if (error) throw toError(error);
  return data as UserPreferences;
}

/**
 * Completes onboarding atomically via the `complete_onboarding` RPC
 * (profile + preferences in ONE transaction — Phase 5 hardening of
 * Phase 1's two sequential writes). Falls back to the sequential
 * writes when the RPC is not yet deployed (migration not applied),
 * so older backends keep working honestly.
 */
export async function completeOnboarding(
  userId: string,
  profilePatch: ProfileUpdate,
  preferencesPatch: UserPreferencesUpdate,
): Promise<Profile> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Backend is not configured.');
  const { error } = await withProfileRequestTimeout((signal) =>
    supabase.rpc('complete_onboarding', {
      p_profile: profilePatch,
      p_preferences: preferencesPatch,
    }).abortSignal(signal),
  );
  if (error) {
    const missingFunction =
      error.message.includes('complete_onboarding') &&
      (error.message.includes('Could not find') ||
        error.message.includes('does not exist') ||
        error.message.includes('PGRST202'));
    if (!missingFunction) throw toError(error);
    const {
      data: { session },
      error: sessionError,
    } = await supabase.auth.getSession();
    if (sessionError) throw toError(sessionError);
    if (!session?.user || session.user.id !== userId) {
      throw new Error('Your sign-in session changed. Sign in again before saving your profile.');
    }
    await ensureProfile(session.user);
    await updateProfile(userId, profilePatch);
    await upsertUserPreferences(userId, preferencesPatch);
  }

  const savedProfile = await fetchProfile(userId);
  if (!savedProfile?.onboarding_completed_at) {
    throw new Error('Onboarding was saved but the completed profile could not be verified.');
  }
  return savedProfile;
}

/**
 * Uploads a locally-picked avatar to the `avatars` bucket under the
 * owner's folder and returns its public URL. No URL is invented: on any
 * failure this throws and the caller keeps the local preview only.
 */
export async function uploadAvatar(userId: string, localUri: string): Promise<string> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Backend is not configured.');

  const extensionMatch = localUri.split('?')[0]?.match(/\.([a-zA-Z0-9]+)$/);
  const extension = (extensionMatch?.[1] ?? 'jpg').toLowerCase();
  const contentType =
    extension === 'png'
      ? 'image/png'
      : extension === 'webp'
        ? 'image/webp'
        : 'image/jpeg';

  const response = await fetch(localUri);
  const blob = await response.blob();
  const path = `${userId}/avatar-${Date.now()}.${extension}`;
  const { error } = await supabase.storage
    .from('avatars')
    .upload(path, blob, { contentType, upsert: true });
  if (error) throw toError(error);

  const { data } = supabase.storage.from('avatars').getPublicUrl(path);
  return data.publicUrl;
}
