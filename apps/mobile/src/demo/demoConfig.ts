/**
 * Demo records are read-only client fixtures and are never written to Supabase.
 * The public prototype includes them by default; deployments can explicitly
 * turn them off with EXPO_PUBLIC_DEMO_MODE=false.
 */
export function resolveDemoModeEnabled(value: string | undefined): boolean {
  return value !== 'false';
}

export const DEMO_MODE_ENABLED = resolveDemoModeEnabled(process.env.EXPO_PUBLIC_DEMO_MODE);

export const DEMO_BADGE = 'DEMO';
