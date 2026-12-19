import { renderHook, act } from '@testing-library/react-native';

const mockReset = jest.fn();
jest.mock('../../services/supabase.service', () => ({
  supabaseService: { auth: { resetPasswordForEmail: (...a: unknown[]) => mockReset(...a) } },
}));

import { usePasswordReset } from '../usePasswordReset';

describe('usePasswordReset', () => {
  it('drops the earlier "sent" message when sending again fails', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    mockReset.mockResolvedValueOnce(undefined).mockRejectedValueOnce(new TypeError('Network request failed'));
    const { result } = await renderHook(() => usePasswordReset());
    await act(async () => { await result.current.request('a@b.c'); });
    expect(result.current).toMatchObject({ sent: true, error: null });
    await act(async () => { await result.current.request('a@b.c'); });
    expect(result.current.sent).toBe(false);
    expect(result.current.error).toMatch(/Could not reach the server/);
  });
});
