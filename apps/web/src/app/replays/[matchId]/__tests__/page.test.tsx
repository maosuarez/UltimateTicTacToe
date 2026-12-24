import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@/services/i18n';

const { getMatch, getMatchMoves, push } = vi.hoisted(() => ({ getMatch: vi.fn(), getMatchMoves: vi.fn(), push: vi.fn() }));
let matchId = 'm1';
vi.mock('next/navigation', () => ({ useParams: () => ({ matchId }), useRouter: () => ({ push }) }));
vi.mock('@/services/supabase.service', () => ({ supabaseService: { matches: { getMatch, getMatchMoves } } }));

import ReplayPage from '../page';

const match = (id: string): Record<string, unknown> => ({
  id, mode: 'online', playerXId: 'a', playerOId: 'b', playerXName: 'Ana', playerOName: 'Leo', result: 'x_wins',
  totalMoves: 2, durationSeconds: 60, startedAt: '2026-05-01', endedAt: '2026-05-01', createdAt: '2026-05-01',
});
const MOVES = [
  { id: 1, matchId: 'm1', moveNumber: 1, player: 'x', macroRow: 1, macroCol: 1, microRow: 0, microCol: 0, timestampMs: 0 },
  { id: 2, matchId: 'm1', moveNumber: 2, player: 'o', macroRow: 0, macroCol: 0, microRow: 1, microCol: 1, timestampMs: 9 },
];
const expectBack = (): void => {
  fireEvent.click(screen.getByRole('button', { name: 'Back' }));
  expect(push).toHaveBeenCalledWith('/history');
};

beforeEach(() => {
  matchId = 'm1';
  Element.prototype.scrollIntoView = vi.fn();
  vi.clearAllMocks();
  getMatch.mockImplementation((id: string) => Promise.resolve(match(id)));
  getMatchMoves.mockResolvedValue(MOVES);
});
afterEach(cleanup);

describe('replay page', () => {
  it('loads the moves once when the match arrives after the first render', async () => {
    let arrive: (m: unknown) => void = () => {};
    getMatch.mockReturnValue(new Promise((resolve) => { arrive = resolve; }));
    const { rerender } = render(<ReplayPage />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading replay…');
    expect(getMatchMoves).not.toHaveBeenCalled();
    arrive(match('m1'));
    expect(await screen.findByRole('heading', { name: 'Ana vs Leo' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Go to end' }));
    rerender(<ReplayPage />);
    expect(screen.getByRole('slider')).toHaveValue('2');
    expect(getMatchMoves).toHaveBeenCalledTimes(1);
  });

  it('loads the new moves when the match changes', async () => {
    const { rerender } = render(<ReplayPage />);
    await screen.findByRole('heading', { name: 'Ana vs Leo' });
    matchId = 'm2';
    rerender(<ReplayPage />);
    await waitFor(() => expect(getMatchMoves).toHaveBeenLastCalledWith('m2'));
    expect(await screen.findByRole('heading', { name: 'Ana vs Leo' })).toBeInTheDocument();
  });

  it('offers a way back while loading', () => {
    getMatch.mockReturnValue(new Promise(() => {}));
    render(<ReplayPage />);
    expectBack();
  });

  it('says that no moves were recorded', async () => {
    getMatchMoves.mockResolvedValue([]);
    render(<ReplayPage />);
    expect(await screen.findByText('This match has no recorded moves, so there is nothing to replay.')).toBeInTheDocument();
    expectBack();
  });

  it.each(['PGRST116', '22P02'])('says that the match does not exist (%s)', async (code) => {
    getMatch.mockRejectedValue({ code, message: 'raw' });
    render(<ReplayPage />);
    expect(await screen.findByRole('alert')).toHaveTextContent('This match does not exist or is no longer available.');
    expectBack();
  });

  it.each([['match', getMatch], ['moves', getMatchMoves]])('reports a failed request for the %s', async (_name, request) => {
    request.mockRejectedValue({ code: 'UNKNOWN', message: 'network down' });
    render(<ReplayPage />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Error loading replay: Something went wrong. Try again.');
    expectBack();
  });
});
