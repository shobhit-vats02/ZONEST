// Row types mirroring supabase/migrations/*_phase1_profiles.sql exactly.
// Keep these in sync with the SQL: Phase 2/3 add their own tables, they do
// not reshape these Phase 1 contracts.

export interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  phone: string | null;
  city: string | null;
  avatar_url: string | null;
  intro: string | null;
  /** Set when onboarding step 5 completes. Null = onboarding incomplete. */
  onboarding_completed_at: string | null;
  /** Phase 5: moderation/admin flag. Set only via SQL/admin tooling. */
  is_admin: boolean;
  /** Phase 5: government-ID verification approved by an admin. */
  id_verified: boolean;
  /** Phase 5: non-null = account suspended by an admin. */
  suspended_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface UserPreferences {
  id: string;
  user_id: string;
  /** ZONEST intention keys (see constants/onboarding INTENTIONS). */
  intentions: string[];
  preferred_city: string | null;
  preferred_locality: string | null;
  budget_min_monthly: number | null;
  budget_max_monthly: number | null;
  move_in_period: string | null;
  accommodation_type: string | null;
  created_at: string;
  updated_at: string;
}

/** Fields the client may write on its own profile row (never `id`/`email`). */
export type ProfileUpdate = Partial<
  Pick<Profile, 'full_name' | 'phone' | 'city' | 'avatar_url' | 'intro' | 'onboarding_completed_at'>
>;

export type UserPreferencesUpdate = Partial<
  Pick<
    UserPreferences,
    | 'intentions'
    | 'preferred_city'
    | 'preferred_locality'
    | 'budget_min_monthly'
    | 'budget_max_monthly'
    | 'move_in_period'
    | 'accommodation_type'
  >
>;
