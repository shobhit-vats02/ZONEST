// Pure routing/session helpers for the auth gate. Kept free of React
// Native and Supabase imports so the decision logic is unit-testable.

export type RouteDecision = 'loading' | 'welcome' | 'onboarding' | 'tabs';

export interface RouteDecisionInput {
  isLoading: boolean;
  hasSession: boolean;
  /** true/false once known; null/undefined while the profile loads. */
  onboardingCompleted?: boolean | null;
}

export function getRouteDecision(input: RouteDecisionInput): RouteDecision {
  if (input.isLoading) return 'loading';
  if (!input.hasSession) return 'welcome';
  // Session exists but we don't yet know onboarding state: stay on the
  // loading gate rather than bouncing the user between stacks.
  if (input.onboardingCompleted == null) return 'loading';
  return input.onboardingCompleted ? 'tabs' : 'onboarding';
}

export interface AuthRedirectTokens {
  accessToken: string;
  refreshToken: string;
  type: string | null;
}

/**
 * Parses Supabase email/deep-link redirects. Supabase delivers tokens in
 * the URL fragment (`#access_token=...&refresh_token=...&type=recovery`)
 * for native implicit flows, and sometimes in the query string. Both are
 * accepted; fragment values win. Returns null when neither token exists.
 */
export function parseAuthRedirectUrl(url: string): AuthRedirectTokens | null {
  const hashIndex = url.indexOf('#');
  const queryIndex = url.indexOf('?');
  const fragment =
    hashIndex >= 0 ? url.slice(hashIndex + 1) : '';
  const query =
    queryIndex >= 0
      ? url.slice(queryIndex + 1, hashIndex > queryIndex ? hashIndex : undefined)
      : '';

  const params = new URLSearchParams(query);
  new URLSearchParams(fragment).forEach((value, key) => {
    params.set(key, value);
  });

  const accessToken = params.get('access_token');
  const refreshToken = params.get('refresh_token');
  if (!accessToken || !refreshToken) return null;
  return { accessToken, refreshToken, type: params.get('type') };
}
