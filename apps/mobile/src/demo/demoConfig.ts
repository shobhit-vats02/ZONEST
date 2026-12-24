/** Demo content is UI-only and is never inserted into Supabase. */
export const DEMO_MODE_ENABLED =
  process.env.EXPO_PUBLIC_DEMO_MODE !== 'false' &&
  (typeof __DEV__ === 'boolean' ? __DEV__ : true);

export const DEMO_BADGE = 'DEMO';
