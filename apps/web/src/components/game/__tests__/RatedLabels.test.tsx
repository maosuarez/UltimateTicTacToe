// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import i18n from '@/services/i18n';
import { useNetworkStore } from '@/stores/network.store';
import { LobbyRated } from '@/components/lobby/LobbyRated';
import { RatedChip } from '../RatedChip';
import { RatedMismatch } from '../RatedMismatch';
import { resultHeader } from '../ResultModal';

const room = (patch: Partial<ReturnType<typeof useNetworkStore.getState>>): void => {
  const p = (playerId: string) => ({ playerId, name: playerId, side: null, ready: false, elo: 0, ping: 0, isHost: false });
  act(() => useNetworkStore.setState({ players: [p('a'), p('b')], myUserId: 'u1', opponentUserId: 'u2', ...patch }));
};

beforeEach(() => useNetworkStore.getState().reset());
afterEach(async () => {
  cleanup();
  await act(() => i18n.changeLanguage('en'));
});

describe('Rated and Casual labels', () => {
  it.each([
    ['en', true, 'Rated', 'Both ratings change.'],
    ['en', false, 'Casual', 'Ratings stay the same. The match still counts in your history.'],
    ['es', true, 'Clasificada', 'Cambia la clasificación de ambos.'],
    ['es', false, 'Casual', 'Las clasificaciones no cambian. La partida cuenta igual en tu historial.'],
  ])('%s, rated=%s: chip %s and lobby text', async (lang, rated, chip, hint) => {
    await act(() => i18n.changeLanguage(lang));
    room({ rated });
    render(<><RatedChip /><LobbyRated /></>);
    expect(screen.getByTestId('rated-chip')).toHaveTextContent(chip);
    expect(screen.getByTestId('lobby-rated')).toHaveTextContent(hint);
  });

  it.each([
    ['me', { myUserId: null }],
    ['the opponent', { opponentUserId: null }],
  ])('tells both players the match is not rated when %s has no account, whatever the choice', (_who, patch) => {
    room({ rated: true, ...patch });
    render(<><RatedChip /><LobbyRated /></>);
    expect(screen.getByTestId('rated-chip')).toHaveTextContent('Casual');
    expect(screen.getByTestId('lobby-rated')).toHaveTextContent('will not be rated: a player has no account');
  });

  it('does not claim a missing account while the host is still alone', () => {
    act(() => useNetworkStore.setState({ players: [], myUserId: 'u1', opponentUserId: null, rated: true }));
    render(<><RatedChip /><LobbyRated /></>);
    expect(screen.getByTestId('rated-chip')).toHaveTextContent('Rated');
    expect(screen.getByTestId('lobby-rated')).toHaveTextContent('Both ratings change.');
  });

  it.each([
    ['a private room', false],
    ['a public room', true],
  ])('says %s with a guest is not rated, whatever the choice', (_n, isPublic) => {
    for (const patch of [{ myIsGuest: true }, { opponentIsGuest: true }]) {
      cleanup();
      room({ rated: true, isPublic, myIsGuest: false, opponentIsGuest: false, ...patch });
      render(<><RatedChip /><LobbyRated /></>);
      expect(screen.getByTestId('rated-chip')).toHaveTextContent('Casual');
      expect(screen.getByTestId('lobby-rated')).toHaveTextContent('will not be rated: a player has no account');
    }
  });

  it('keeps two accounts rated', () => {
    room({ rated: true, myIsGuest: false, opponentIsGuest: false });
    render(<RatedChip />);
    expect(screen.getByTestId('rated-chip')).toHaveTextContent('Rated');
  });

  it('shows the mismatch warning only after a difference was found', () => {
    room({ rated: true });
    render(<RatedMismatch />);
    expect(screen.queryByRole('alert')).toBeNull();
    act(() => useNetworkStore.setState({ ratedMismatch: true }));
    expect(screen.getByRole('alert')).toHaveTextContent('different rating');
  });

  it('adds the label to the result header', () => {
    expect(resultHeader(i18n.t, 'victory', 'X', 'online', 'resignation', 'Casual').subtitle).toBe('Resignation · Online · Casual');
    expect(resultHeader(i18n.t, 'victory', 'X', 'online', 'resignation').subtitle).toBe('Resignation · Online');
  });
});
