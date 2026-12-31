// Central mobile configuration. Only PUBLIC client values live here.
// The Supabase anon key is designed to ship in a client (Row Level
// Security protects the data). The service_role key must never appear
// in this app or repository — privileged operations belong on a server.

export const APP_NAME = 'ZONEST';
export const APP_TAGLINE = 'Find your home. Find your people.';

/** Must match `scheme` in app.json and the documented bundle IDs. */
export const DEEP_LINK_SCHEME = 'zonest';
export const BUNDLE_ID = 'com.zonest.app';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

export const API_BASE_URL = (process.env.EXPO_PUBLIC_API_BASE_URL ?? '').trim().replace(/\/$/, '');
export const isApiConfigured = /^https?:\/\//i.test(API_BASE_URL);

export const SUPABASE_URL = supabaseUrl.trim();
export const SUPABASE_ANON_KEY = supabaseAnonKey.trim();

export const isSupabaseConfigured =
  SUPABASE_URL.startsWith('https://') && SUPABASE_ANON_KEY.length > 20;

export const BACKEND_NOT_CONFIGURED_MESSAGE =
  'Backend is not configured yet. Add EXPO_PUBLIC_SUPABASE_URL and ' +
  'EXPO_PUBLIC_SUPABASE_ANON_KEY to apps/mobile/.env (see .env.example ' +
  'and docs/SETUP_SUPABASE.md), then restart the app.';
