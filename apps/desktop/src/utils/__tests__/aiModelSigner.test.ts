import { describe, it, expect } from 'vitest';
import type { AuthSession, UserProfile } from '@/types/user.types';
import { resolveSigner } from '@/utils/aiModelSigner';

const session = (userId: string, isAnonymous = false): AuthSession => ({
  userId,
  email: isAnonymous ? '' : 'a@b.c',
  accessToken: 't',
  refreshToken: 'r',
  expiresAt: 0,
  isAnonymous,
});

const profile = (id: string, displayName: string): UserProfile => ({
  id,
  username: 'u',
  displayName,
  avatarUrl: null,
  countryCode: null,
  bio: null,
  rating: 1200,
  createdAt: '',
  updatedAt: '',
});

describe('resolveSigner', () => {
  it('signs with the session user id and the profile display name', () => {
    expect(resolveSigner(session('u1'), profile('u1', 'Ana'), null)).toEqual({ user_id: 'u1', display_name: 'Ana' });
  });

  it('lets an anonymous (guest) user sign with the generated guest name', () => {
    expect(resolveSigner(session('g1', true), null, 'Guest_AB12CD')).toEqual({
      user_id: 'g1',
      display_name: 'Guest_AB12CD',
    });
  });

  it('returns null without a session', () => {
    expect(resolveSigner(null, profile('u1', 'Ana'), 'Guest_X')).toBeNull();
  });

  it('returns null while no display name is known (profile still loading)', () => {
    expect(resolveSigner(session('u1'), null, null)).toBeNull();
  });

  it('ignores a stale profile that belongs to another user', () => {
    expect(resolveSigner(session('u2'), profile('u1', 'Ana'), null)).toBeNull();
  });
});
