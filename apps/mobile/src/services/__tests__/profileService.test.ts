/// <reference types="jest" />
import type { Profile } from '@/types/database';

import { getSupabaseClient } from '../supabase';
import { completeOnboarding, ensureProfile } from '../profileService';

jest.mock('../supabase', () => ({
  getSupabaseClient: jest.fn(),
}));

const mockedGetSupabaseClient = jest.mocked(getSupabaseClient);

describe('completeOnboarding', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('returns the saved, completed profile after the RPC succeeds', async () => {
    const savedProfile = {
      id: 'user-1',
      onboarding_completed_at: '2026-12-24T00:00:00.000Z',
    } as Profile;
    const profileQuery = {
      abortSignal: jest.fn(),
      maybeSingle: jest.fn().mockResolvedValue({ data: savedProfile, error: null }),
    };
    profileQuery.abortSignal.mockReturnValue(profileQuery);
    const eq = jest.fn().mockReturnValue(profileQuery);
    const select = jest.fn().mockReturnValue({ eq });
    const rpc = jest.fn().mockReturnValue({
      abortSignal: jest.fn().mockResolvedValue({ error: null }),
    });
    const from = jest.fn().mockReturnValue({ select });

    mockedGetSupabaseClient.mockReturnValue({ rpc, from } as never);

    await expect(
      completeOnboarding(
        'user-1',
        { onboarding_completed_at: savedProfile.onboarding_completed_at },
        {},
      ),
    ).resolves.toBe(savedProfile);
    expect(rpc).toHaveBeenCalledWith('complete_onboarding', {
      p_profile: { onboarding_completed_at: savedProfile.onboarding_completed_at },
      p_preferences: {},
    });
    expect(from).toHaveBeenCalledWith('profiles');
  });

  it('does not report completion when the saved profile is still incomplete', async () => {
    const profileQuery = {
      abortSignal: jest.fn(),
      maybeSingle: jest.fn().mockResolvedValue({ data: null, error: null }),
    };
    profileQuery.abortSignal.mockReturnValue(profileQuery);
    const eq = jest.fn().mockReturnValue(profileQuery);
    const select = jest.fn().mockReturnValue({ eq });
    const rpc = jest.fn().mockReturnValue({
      abortSignal: jest.fn().mockResolvedValue({ error: null }),
    });
    const from = jest.fn().mockReturnValue({ select });

    mockedGetSupabaseClient.mockReturnValue({ rpc, from } as never);

    await expect(completeOnboarding('user-1', {}, {})).rejects.toThrow(
      'Onboarding was saved but the completed profile could not be verified.',
    );
  });
});

describe('ensureProfile', () => {
  it('creates a missing profile but does not overwrite an existing one', async () => {
    const savedProfile = {
      id: 'user-1',
      onboarding_completed_at: '2026-12-24T00:00:00.000Z',
    } as Profile;
    const upsert = jest.fn().mockReturnValue({
      abortSignal: jest.fn().mockResolvedValue({ error: null }),
    });
    const profileQuery = {
      abortSignal: jest.fn(),
      maybeSingle: jest.fn().mockResolvedValue({ data: savedProfile, error: null }),
    };
    profileQuery.abortSignal.mockReturnValue(profileQuery);
    const eq = jest.fn().mockReturnValue(profileQuery);
    const select = jest.fn().mockReturnValue({ eq });
    const from = jest
      .fn()
      .mockReturnValueOnce({ upsert })
      .mockReturnValueOnce({ select });

    mockedGetSupabaseClient.mockReturnValue({ from } as never);

    await expect(
      ensureProfile({
        id: 'user-1',
        email: 'user@example.com',
        user_metadata: { full_name: 'Auth Metadata Name' },
      } as never),
    ).resolves.toBe(savedProfile);

    expect(upsert).toHaveBeenCalledWith(
      {
        id: 'user-1',
        email: 'user@example.com',
        full_name: 'Auth Metadata Name',
      },
      { onConflict: 'id', ignoreDuplicates: true },
    );
  });
});
