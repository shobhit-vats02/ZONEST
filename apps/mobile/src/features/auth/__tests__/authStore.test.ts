import { getSupabaseClient } from '@/services/supabase';

import { teardownAuthStoreForTests, useAuthStore } from '../authStore';

jest.mock('@/services/supabase', () => ({
  getSupabaseClient: jest.fn(),
}));

jest.mock('@/services/profileService', () => ({
  ensureProfile: jest.fn(),
}));

const mockedGetSupabaseClient = jest.mocked(getSupabaseClient);

describe('auth session restoration', () => {
  afterEach(() => {
    teardownAuthStoreForTests();
    useAuthStore.setState({
      user: null,
      session: null,
      isLoading: true,
      initializationError: null,
    });
    jest.clearAllMocks();
  });

  it('surfaces a session restoration failure and allows a retry', async () => {
    const getSession = jest.fn().mockRejectedValue(new Error('storage unavailable'));
    const onAuthStateChange = jest.fn().mockReturnValue({
      data: { subscription: { unsubscribe: jest.fn() } },
    });
    mockedGetSupabaseClient.mockReturnValue({
      auth: { getSession, onAuthStateChange },
    } as never);

    await useAuthStore.getState().initialize();

    expect(useAuthStore.getState().isLoading).toBe(false);
    expect(useAuthStore.getState().initializationError).toContain(
      'restore your sign-in session',
    );

    getSession.mockResolvedValue({ data: { session: null }, error: null });
    await useAuthStore.getState().initialize();
    expect(useAuthStore.getState().initializationError).toBeNull();
  });
});
