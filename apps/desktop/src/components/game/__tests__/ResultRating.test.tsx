// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import type { RatingResult } from '@ultimate-tricki/game-core';
import i18n from '@/services/i18n';
import { ResultRating } from '../ResultRating';

afterEach(async () => {
  cleanup();
  await act(() => i18n.changeLanguage('en'));
});

const show = (result: RatingResult | null): void => { render(<ResultRating result={result} />); };

describe('ResultRating', () => {
  it('shows a gain with the new rating', () => {
    show({ status: 'rated', change: 24, newRating: 1024 });
    expect(screen.getByTestId('result-rating-change')).toHaveTextContent('+24');
    expect(screen.getByTestId('result-rating-new')).toHaveTextContent('New rating 1024');
  });

  it('shows a loss', () => {
    show({ status: 'rated', change: -16, newRating: 984 });
    expect(screen.getByTestId('result-rating-change')).toHaveTextContent('-16');
    expect(screen.getByTestId('result-rating-new')).toHaveTextContent('New rating 984');
  });

  it('shows a zero change as a rated result', () => {
    show({ status: 'rated', change: 0, newRating: 1000 });
    expect(screen.getByTestId('result-rating-change')).toHaveTextContent('±0');
  });

  it('shows only the change when the new rating could not be read', () => {
    show({ status: 'rated', change: 8, newRating: null });
    expect(screen.getByTestId('result-rating-change')).toHaveTextContent('+8');
    expect(screen.queryByTestId('result-rating-new')).toBeNull();
  });

  it('says an unrated match was not rated and shows no change', () => {
    show({ status: 'unrated' });
    expect(screen.getByTestId('result-rating')).toHaveTextContent('Not rated');
    expect(screen.queryByTestId('result-rating-change')).toBeNull();
  });

  it('shows no number while waiting', () => {
    show({ status: 'waiting' });
    expect(screen.getByTestId('result-rating')).toHaveTextContent('Updating your rating');
    expect(screen.queryByTestId('result-rating-change')).toBeNull();
  });

  it.each([null, { status: 'unavailable' } as const])('shows nothing for %j', (result) => {
    show(result);
    expect(screen.queryByTestId('result-rating')).toBeNull();
  });

  it('is translated', async () => {
    await act(() => i18n.changeLanguage('es'));
    show({ status: 'rated', change: 24, newRating: 1024 });
    expect(screen.getByTestId('result-rating-new')).toHaveTextContent('Nueva clasificación 1024');
  });
});
