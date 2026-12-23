import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

import { isSupabaseConfigured, SUPABASE_ANON_KEY, SUPABASE_URL } from '@/constants/config';

import { largeSecureStore } from './storage';

let client: SupabaseClient | null = null;

/**
 * Returns the shared Supabase client, or null when no project has been
 * configured yet (honest "not configured" state — never a fake backend).
 * Lazily created so importing this module never throws in tests/tooling.
 */
export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured) return null;
  if (!client) {
    client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        // SecureStore is native-only. Web auth sessions use browser storage;
        // native sessions continue to use the chunked keychain/keystore adapter.
        storage: Platform.OS === 'web' ? AsyncStorage : largeSecureStore,
        autoRefreshToken: true,
        persistSession: true,
        // React Native has no URL session to detect; deep links are
        // parsed explicitly (see app/(auth)/callback.tsx).
        detectSessionInUrl: false,
      },
    });
  }
  return client;
}
