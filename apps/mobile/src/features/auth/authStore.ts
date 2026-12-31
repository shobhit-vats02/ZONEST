import type { Session, User } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import { create } from 'zustand';

import {
  BACKEND_NOT_CONFIGURED_MESSAGE,
  isSupabaseConfigured,
} from '@/constants/config';
import { ensureProfile } from '@/services/profileService';
import { getSupabaseClient } from '@/services/supabase';

export interface AuthActionResult {
  error: string | null;
}

export interface SignUpResult extends AuthActionResult {
  /** True when Supabase requires email confirmation before sign-in. */
  needsEmailConfirmation: boolean;
}

/** Maps raw Supabase messages to calm, user-facing copy (never stack traces). */
export function readableAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes('invalid login credentials')) {
    return 'Email or password is incorrect. Please try again.';
  }
  if (lower.includes('already registered') || lower.includes('already exists')) {
    return 'An account with this email already exists. Try signing in instead.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Please confirm your email first — check your inbox for the confirmation link.';
  }
  if (lower.includes('rate limit') || lower.includes('too many')) {
    return 'Too many attempts. Please wait a moment and try again.';
  }
  if (lower.includes('password')) {
    return 'That password does not meet the requirements. Use at least 8 characters with a letter and a number.';
  }
  return 'Something went wrong. Please try again.';
}

interface AuthState {
  user: User | null;
  session: Session | null;
  isLoading: boolean;
  isConfigured: boolean;
  initializationError: string | null;
  initialize: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<AuthActionResult>;
  signUp: (input: {
    fullName: string;
    email: string;
    password: string;
  }) => Promise<SignUpResult>;
  signOut: () => Promise<AuthActionResult>;
  sendPasswordReset: (email: string) => Promise<AuthActionResult>;
  updatePassword: (password: string) => Promise<AuthActionResult>;
}

let initialized = false;
let unsubscribe: (() => void) | null = null;

export const useAuthStore = create<AuthState>()((set, get) => ({
  user: null,
  session: null,
  isLoading: true,
  isConfigured: isSupabaseConfigured,
  initializationError: null,

  initialize: async () => {
    if (initialized) return;
    initialized = true;
    const supabase = getSupabaseClient();
    if (!supabase) {
      set({ isLoading: false, isConfigured: false });
      return;
    }

    set({ isLoading: true, initializationError: null });
    try {
      const { data, error } = await supabase.auth.getSession();
      if (error) throw error;

      const session = data.session;
      set({ session, user: session?.user ?? null, isLoading: false });

      const subscription = supabase.auth.onAuthStateChange((event, nextSession) => {
        set({
          session: nextSession,
          user: nextSession?.user ?? null,
          isLoading: false,
          initializationError: null,
        });
        if (
          nextSession?.user &&
          (event === 'SIGNED_IN' || event === 'INITIAL_SESSION')
        ) {
          // Profile creation is retried by the next initial session if it fails.
          void ensureProfile(nextSession.user).catch(() => undefined);
        }
      });
      unsubscribe = () => subscription.data.subscription.unsubscribe();
    } catch {
      initialized = false;
      set({
        isLoading: false,
        initializationError: 'We could not restore your sign-in session. Check your connection and retry.',
      });
    }
  },

  signIn: async (email, password) => {
    const supabase = getSupabaseClient();
    if (!supabase) return { error: BACKEND_NOT_CONFIGURED_MESSAGE };
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error: error ? readableAuthError(error.message) : null };
  },

  signUp: async ({ fullName, email, password }) => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      return { error: BACKEND_NOT_CONFIGURED_MESSAGE, needsEmailConfirmation: false };
    }
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName },
        // Actual routed path is /callback (the (auth) group is not a URL
        // segment). This must also be allow-listed in Supabase dashboard
        // Auth redirect URLs — see docs/SETUP_SUPABASE.md.
        emailRedirectTo: Linking.createURL('callback'),
      },
    });
    if (error) {
      return {
        error: readableAuthError(error.message),
        needsEmailConfirmation: false,
      };
    }
    // With email confirmation enabled there is no session yet: the user
    // must confirm before sign-in, and the profile row is created on
    // their first authenticated session (see listener above).
    return {
      error: null,
      needsEmailConfirmation: !data.session && Boolean(data.user),
    };
  },

  signOut: async () => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      set({ session: null, user: null });
      return { error: null };
    }
    const { error } = await supabase.auth.signOut();
    if (!error) set({ session: null, user: null });
    return { error: error ? readableAuthError(error.message) : null };
  },

  sendPasswordReset: async (email) => {
    const supabase = getSupabaseClient();
    if (!supabase) return { error: BACKEND_NOT_CONFIGURED_MESSAGE };
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: Linking.createURL('reset-password'),
    });
    return { error: error ? readableAuthError(error.message) : null };
  },

  updatePassword: async (password) => {
    const supabase = getSupabaseClient();
    if (!supabase) return { error: BACKEND_NOT_CONFIGURED_MESSAGE };
    const { error } = await supabase.auth.updateUser({ password });
    return { error: error ? readableAuthError(error.message) : null };
  },
}));

/** Test/dev cleanup hook: tears down the auth listener started by initialize(). */
export function teardownAuthStoreForTests(): void {
  unsubscribe?.();
  unsubscribe = null;
  initialized = false;
}
