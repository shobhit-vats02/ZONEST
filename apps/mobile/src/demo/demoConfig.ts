/**
 * Demo records are read-only client fixtures and are never written to Supabase.
 * Production deployments must opt in explicitly; local Expo development keeps
 * the convenient default unless the flag is explicitly disabled.
 */
export function resolveDemoModeEnabled(value: string | undefined, isDevelopment: boolean): boolean {
  return value === 'true' || (value !== 'false' && isDevelopment);
}

export const DEMO_MODE_ENABLED = resolveDemoModeEnabled(
  process.env.EXPO_PUBLIC_DEMO_MODE,
  typeof __DEV__ === 'boolean' ? __DEV__ : false,
);

export const DEMO_BADGE = 'DEMO';
