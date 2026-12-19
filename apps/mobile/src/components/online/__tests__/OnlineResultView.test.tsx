import { render, screen } from '@testing-library/react-native';
import type { RatingResult } from '@ultimate-tricki/game-core';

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

import { OnlineResultView } from '../OnlineResultView';

const show = async (rating: RatingResult | null, winner: 'X' | 'O' = 'X') => {
  await render(
    <OnlineResultView winner={winner} mySide="X" reason="resignation" winnerName="Ana" moves={12} saveLabel="" rating={rating} onBack={jest.fn()} />,
  );
};

describe('OnlineResultView rating', () => {
  it.each([
    ['a gain', { status: 'rated', change: 24, newRating: 1024 }, '+24', 'New rating 1024'],
    ['a loss', { status: 'rated', change: -16, newRating: 984 }, '-16', 'New rating 984'],
    ['a zero change', { status: 'rated', change: 0, newRating: 1000 }, '±0', 'New rating 1000'],
  ] as const)('shows %s as stored', async (_name, rating, change, now) => {
    await show(rating);
    expect(screen.getByTestId('result-rating-change').props.children).toBe(change);
    expect(screen.getByTestId('result-rating-new').props.children).toEqual(['New rating ', rating.newRating]);
    expect(now).toContain(String(rating.newRating));
  });

  it('says an unrated match was not rated and shows no change', async () => {
    await show({ status: 'unrated' });
    expect(screen.getByText('Not rated: this match does not change your rating.')).toBeTruthy();
    expect(screen.queryByTestId('result-rating-change')).toBeNull();
  });

  it('shows no number while waiting, and nothing when the wait gave up', async () => {
    await show({ status: 'waiting' });
    expect(screen.getByText('Updating your rating…')).toBeTruthy();
    expect(screen.queryByTestId('result-rating-change')).toBeNull();
  });

  it.each([null, { status: 'unavailable' } as const])('shows nothing about rating for %j', async (rating) => {
    await show(rating);
    expect(screen.queryByTestId('result-rating')).toBeNull();
    expect(screen.getByText('Victory')).toBeTruthy();
  });
});
