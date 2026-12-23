import { beforeEach, describe, expect, it, vi } from 'vitest';

const getFriends = vi.fn();
const sendRequest = vi.fn();
vi.mock('@/services/supabase.service', () => ({
  supabaseService: { friends: { getFriends: () => getFriends(), getRequests: async () => [], getSentRequests: async () => [], getSuggested: async () => [], sendRequest: (...a: unknown[]) => sendRequest(...a) } },
}));

const { useFriendsStore } = await import('../friends.store');

beforeEach(() => {
  vi.clearAllMocks();
  useFriendsStore.setState({ friends: [], error: null, loading: false });
});

describe('useFriendsStore errors', () => {
  it('keeps a key for a failed list load, never the provider text', async () => {
    getFriends.mockRejectedValue({ code: '57014', message: 'canceling statement due to statement timeout' });
    await useFriendsStore.getState().fetchFriends('u1');
    expect(useFriendsStore.getState().error).toBe('errors.timeout');
  });

  it('rejects a failed request to the form and leaves the list state alone', async () => {
    sendRequest.mockRejectedValue({ code: 'USER_NOT_FOUND', message: 'No player named "x"' });
    await expect(useFriendsStore.getState().sendRequest('u1', 'x')).rejects.toMatchObject({ code: 'USER_NOT_FOUND' });
    expect(useFriendsStore.getState().error).toBeNull();
  });
});
