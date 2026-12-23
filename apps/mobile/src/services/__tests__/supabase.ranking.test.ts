// The position of one account, in the same order as the list.
const mockSingle = jest.fn();
const mockOr = jest.fn();
const mockFrom = { select: (_: string, o?: { head?: boolean }) => (o?.head ? { eq: () => ({ or: mockOr }) } : { eq: () => ({ single: mockSingle }) }) };
jest.mock('@supabase/supabase-js', () => ({ createClient: () => ({ auth: {}, from: () => mockFrom }) }));
jest.mock('expo-web-browser', () => ({}));
jest.mock('expo-crypto', () => ({ randomUUID: () => '00000000-0000-4000-8000-000000000000' }));
jest.mock('expo-auth-session', () => ({ makeRedirectUri: () => 'tricki://auth/callback' }));

process.env.EXPO_PUBLIC_SUPABASE_URL = 'http://localhost:54321';
process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = 'anon-key';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { supabaseService } = require('../supabase.service') as typeof import('../supabase.service');

beforeEach(() => { mockSingle.mockResolvedValue({ data: { id: 'u1', username: 'nova', rating: 1256, user_stats: null }, error: null }); });

it('counts who is above, ties by id', async () => {
  mockOr.mockResolvedValue({ count: 47, error: null });
  const entry = await supabaseService.stats.getRankingEntry('u1');
  expect(mockOr).toHaveBeenCalledWith('rating.gt.1256,and(rating.eq.1256,id.lt.u1)');
  expect(entry.rank).toBe(48);
  expect(entry.stats.totalMatches).toBe(0);
});

it('gives no position when the count fails', async () => {
  mockOr.mockResolvedValue({ count: null, error: { code: 'X', message: 'no' } });
  await expect(supabaseService.stats.getRankingEntry('u1')).rejects.toBeTruthy();
});
