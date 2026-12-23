// The whole match list: the server gives a limited number of rows in one answer.
const mockRange = jest.fn();
const mockQuery = { select: () => mockQuery, or: () => mockQuery, order: () => mockQuery, limit: () => mockQuery, range: (from: number, to: number) => mockRange(from, to) };
jest.mock('@supabase/supabase-js', () => ({ createClient: () => ({ auth: {}, from: () => mockQuery }) }));
jest.mock('expo-web-browser', () => ({}));
jest.mock('expo-crypto', () => ({ randomUUID: () => '00000000-0000-4000-8000-000000000000' }));
jest.mock('expo-auth-session', () => ({ makeRedirectUri: () => 'tricki://auth/callback' }));

process.env.EXPO_PUBLIC_SUPABASE_URL = 'http://localhost:54321';
process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = 'anon-key';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { supabaseService } = require('../supabase.service') as typeof import('../supabase.service');

const rows = (from: number, count: number): { id: string }[] => Array.from({ length: count }, (_, i) => ({ id: `m${from + i}` }));

beforeEach(() => mockRange.mockReset());

it('asks page by page until the last one, and keeps a match that came twice once', async () => {
  mockRange.mockResolvedValueOnce({ data: rows(0, 500), error: null }).mockResolvedValueOnce({ data: rows(499, 21), error: null });
  const all = await supabaseService.matches.getUserMatches('u1');
  expect(mockRange.mock.calls).toEqual([[0, 499], [500, 999]]);
  expect(all).toHaveLength(520);
});

it('fails as a whole when a page fails, instead of giving half of the list', async () => {
  mockRange.mockResolvedValueOnce({ data: rows(0, 500), error: null }).mockResolvedValueOnce({ data: null, error: { code: 'X', message: 'no' } });
  await expect(supabaseService.matches.getUserMatches('u1')).rejects.toBeTruthy();
});
