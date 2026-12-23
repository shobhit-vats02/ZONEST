/// <reference types="jest" />
import { getRouteDecision, parseAuthRedirectUrl } from '../authRedirect';

describe('getRouteDecision', () => {
  it('loading while auth state is unresolved', () => {
    expect(getRouteDecision({ isLoading: true, hasSession: false })).toBe('loading');
  });

  it('welcome when signed out', () => {
    expect(getRouteDecision({ isLoading: false, hasSession: false })).toBe('welcome');
  });

  it('loading while a signed-in profile is still loading', () => {
    expect(
      getRouteDecision({ isLoading: false, hasSession: true, onboardingCompleted: null }),
    ).toBe('loading');
  });

  it('onboarding when signed in but incomplete', () => {
    expect(
      getRouteDecision({ isLoading: false, hasSession: true, onboardingCompleted: false }),
    ).toBe('onboarding');
  });

  it('tabs when signed in and complete', () => {
    expect(
      getRouteDecision({ isLoading: false, hasSession: true, onboardingCompleted: true }),
    ).toBe('tabs');
  });
});

describe('parseAuthRedirectUrl', () => {
  it('parses tokens from the URL fragment (Supabase implicit flow)', () => {
    const parsed = parseAuthRedirectUrl(
      'zonest://callback#access_token=aaa&refresh_token=bbb&type=recovery',
    );
    expect(parsed).toEqual({ accessToken: 'aaa', refreshToken: 'bbb', type: 'recovery' });
  });

  it('parses tokens from the query string', () => {
    const parsed = parseAuthRedirectUrl('zonest://callback?access_token=x&refresh_token=y');
    expect(parsed?.accessToken).toBe('x');
    expect(parsed?.refreshToken).toBe('y');
    expect(parsed?.type).toBeNull();
  });

  it('prefers fragment values over query values', () => {
    const parsed = parseAuthRedirectUrl(
      'zonest://callback?access_token=query#access_token=fragment&refresh_token=r',
    );
    expect(parsed?.accessToken).toBe('fragment');
  });

  it('returns null without both tokens', () => {
    expect(parseAuthRedirectUrl('zonest://callback#access_token=only')).toBeNull();
    expect(parseAuthRedirectUrl('zonest://home')).toBeNull();
    expect(parseAuthRedirectUrl('')).toBeNull();
  });
});
