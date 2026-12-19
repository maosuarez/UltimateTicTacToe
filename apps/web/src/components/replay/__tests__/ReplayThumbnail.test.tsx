import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';

const getMatchMoves = vi.fn();
vi.mock('@/services/supabase.service', () => ({
  supabaseService: { matches: { getMatchMoves: (id: string) => getMatchMoves(id) } },
}));

import { ReplayThumbnail } from '../ReplayThumbnail';

const move = (n: number, player: 'x' | 'o', sb: number, cell: number) => ({
  id: n, matchId: 'm', moveNumber: n, player,
  macroRow: Math.floor(sb / 3), macroCol: sb % 3, microRow: Math.floor(cell / 3), microCol: cell % 3, timestampMs: 0,
});

afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe('ReplayThumbnail', () => {
  it('shows a dimmed placeholder while loading, then the final board', async () => {
    let resolve: (v: unknown) => void = () => {};
    getMatchMoves.mockReturnValue(new Promise((r) => { resolve = r; }));
    render(<ReplayThumbnail matchId="m1" blueColor="#00f" redColor="#f00" />);

    const thumb = screen.getByRole('img');
    expect(thumb).toHaveAttribute('data-state', 'loading');
    expect(thumb).toHaveStyle({ width: '64px', height: '64px' });

    resolve([move(1, 'x', 0, 0), move(2, 'x', 0, 1), move(3, 'x', 0, 2)]);
    await waitFor(() => expect(screen.getByRole('img')).toHaveAttribute('data-state', 'ready'));
  });

  it.each([
    ['an empty move log', () => getMatchMoves.mockResolvedValue([])],
    ['a failed fetch', () => getMatchMoves.mockRejectedValue(new Error('offline'))],
  ])('falls back to an icon, not a board, for %s without changing size', async (_label, arrange) => {
    arrange();
    const id = `m-${_label}`;
    render(<ReplayThumbnail matchId={id} blueColor="#00f" redColor="#f00" />);

    await waitFor(() => expect(screen.getByRole('img')).toHaveAttribute('data-state', 'unavailable'));
    expect(screen.getByRole('img')).toHaveStyle({ width: '64px', height: '64px' });
    expect(screen.getByRole('img').firstElementChild?.tagName.toLowerCase()).toBe('svg');
  });

  it('fetches each match once and reuses it across mounts', async () => {
    getMatchMoves.mockResolvedValue([move(1, 'x', 4, 4)]);
    const { unmount } = render(<ReplayThumbnail matchId="cached" blueColor="#00f" redColor="#f00" />);
    await waitFor(() => expect(screen.getByRole('img')).toHaveAttribute('data-state', 'ready'));
    unmount();

    render(<ReplayThumbnail matchId="cached" blueColor="#00f" redColor="#f00" />);
    await waitFor(() => expect(screen.getByRole('img')).toHaveAttribute('data-state', 'ready'));
    expect(getMatchMoves).toHaveBeenCalledTimes(1);
  });
});
