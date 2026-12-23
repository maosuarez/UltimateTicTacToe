import { AccessibilityInfo } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { initGame, type RatingResult, type RematchPhase } from '@ultimate-tricki/game-core';

// Same Text/TextInput stand-ins as the LoginScreen test (see there for why).
jest.mock('react-native', () => {
  const actual = jest.requireActual('react-native');
  const { createElement } = jest.requireActual('react');
  const Text = (p: Record<string, unknown>) => createElement('Text', p);
  const TextInput = (p: Record<string, unknown>) => createElement('TextInput', p);
  return new Proxy(actual, {
    get: (target, key) => (key === 'Text' ? Text : key === 'TextInput' ? TextInput : target[key as keyof typeof target]),
  });
});
jest.mock('../../../services/supabase.service', () => ({ supabaseService: {}, isSupabaseConfigured: () => false, newId: () => 'id' }));

import { OnlineResultView } from '../OnlineResultView';

const onRematch = jest.fn();
const onNewRival = jest.fn();
beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
});

interface Options { rating?: RatingResult | null; winner?: 'X' | 'O' | 'draw'; phase?: RematchPhase; reason?: 'grid_victory' | 'resignation' }
const show = async ({ rating = null, winner = 'X', phase = 'idle', reason = 'resignation' }: Options) => {
  await render(
    <OnlineResultView
      game={initGame()} winner={winner} mySide="X" reason={reason} playerX="Ana" playerO="Bea" stats={{ boardsX: 4, boardsO: 2, durationSeconds: 192 }}
      saveState="saved" rating={rating} offer={{ phase, rival: 'Bea' }} onRematch={onRematch} onNewRival={onNewRival} onHome={jest.fn()} onViewBoard={jest.fn()}
    />,
  );
  await act(async () => {});
};

describe('OnlineResultView rating', () => {
  it.each([
    ['a gain', { status: 'rated', change: 24, newRating: 1024 }, '+24', 'ELO 1024'],
    ['a loss', { status: 'rated', change: -16, newRating: 984 }, '-16', 'ELO 984'],
    ['a zero change', { status: 'rated', change: 0, newRating: 1000 }, '±0', 'ELO 1000'],
  ] as const)('shows %s as stored', async (_name, rating, change, now) => {
    await show({ rating });
    expect(screen.getByTestId('result-rating-change').props.children).toBe(change);
    expect(screen.getByTestId('result-rating-new').props.children).toBe(now);
  });

  it('says an unrated match was not rated and shows no change', async () => {
    await show({ rating: { status: 'unrated' } });
    expect(screen.getByText('Not rated: this match does not change your rating.')).toBeTruthy();
    expect(screen.queryByTestId('result-rating-change')).toBeNull();
  });

  it('shows no number while waiting', async () => {
    await show({ rating: { status: 'waiting' } });
    expect(screen.getByText('Updating your rating…')).toBeTruthy();
    expect(screen.queryByTestId('result-rating-change')).toBeNull();
  });

  it.each([null, { status: 'unavailable' } as const])('shows nothing about rating for %j', async (rating) => {
    await show({ rating });
    expect(screen.queryByTestId('result-rating')).toBeNull();
    expect(screen.getByText('You won!')).toBeTruthy();
  });
});

describe('OnlineResultView outcome', () => {
  it('tells who won, the score, how and how long', async () => {
    await show({});
    expect(screen.getByLabelText('Ana 4, Bea 2')).toBeTruthy();
    expect(screen.getByText('Bea resigned · 3:12')).toBeTruthy();
  });

  it('does not call a draw a victory', async () => {
    await show({ winner: 'draw', reason: 'grid_victory' });
    expect(screen.getByText('Draw')).toBeTruthy();
    expect(screen.getByText('Nobody made a line · 3:12')).toBeTruthy();
  });

  it('throws confetti only for a winner who allows motion', async () => {
    await show({});
    expect(screen.queryByTestId('confetti', { includeHiddenElements: true })).toBeNull();
    await screen.unmount();
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
    await show({ winner: 'O' });
    expect(screen.queryByTestId('confetti', { includeHiddenElements: true })).toBeNull();
    await screen.unmount();
    await show({});
    expect(screen.getByTestId('confetti', { includeHiddenElements: true })).toBeTruthy();
  });
});

describe('OnlineResultView rematch', () => {
  const press = async (): Promise<void> => { await act(async () => { fireEvent.press(screen.getByTestId('result-primary')); }); };

  it.each([
    ['idle', 'Rematch', 'against Bea'],
    ['invited', 'Accept rematch', 'Bea is waiting for you'],
    ['silent', 'Rematch', 'Bea is not answering. You can ask again.'],
  ] as const)('%s: asks the rival', async (phase, label, detail) => {
    await show({ phase });
    expect(screen.getByText(label)).toBeTruthy();
    expect(screen.getByText(detail)).toBeTruthy();
    await press();
    expect(onRematch).toHaveBeenCalledTimes(1);
    expect(screen.getByText('New opponent')).toBeTruthy();
  });

  it.each([['waiting', 'Waiting for Bea…'], ['starting', 'Starting the rematch…']] as const)('%s: cannot ask twice', async (phase, label) => {
    await show({ phase });
    expect(screen.getByText(label)).toBeTruthy();
    expect(screen.getByTestId('result-primary').props.accessibilityState).toMatchObject({ disabled: true, busy: true });
  });

  it('says the rival wants more instead of how the match ended', async () => {
    await show({ phase: 'invited' });
    expect(screen.getByText('Bea wants to play again')).toBeTruthy();
    expect(screen.queryByText(/resigned/)).toBeNull();
  });

  it('left: leads to somebody else', async () => {
    await show({ phase: 'left' });
    expect(screen.getByText('Bea has left')).toBeTruthy();
    expect(screen.queryByText('Rematch')).toBeNull();
    await press();
    expect(onNewRival).toHaveBeenCalledTimes(1);
  });
});
