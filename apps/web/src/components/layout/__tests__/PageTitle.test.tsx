import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import { timed } from '@ultimate-tricki/game-core';

let pathname = '/';
vi.mock('next/navigation', () => ({ usePathname: () => pathname }));

import i18n from '@/services/i18n';
import { useGameStore } from '@/stores/gameStore';
import { useUserStore } from '@/stores/userStore';
import { PageTitle } from '../PageTitle';

const ROUTES: Array<[string, string, string]> = [
  ['/', 'Home', 'Inicio'], ['/create', 'Create game', 'Crear partida'], ['/join', 'Join game', 'Unirse a una partida'],
  ['/lobby', 'Lobby', 'Sala'], ['/play', 'Match', 'Partida'], ['/friends', 'Friends', 'Amigos'],
  ['/history', 'History', 'Historial'], ['/ranking', 'Ranking', 'Ranking'], ['/replays', 'Saved replays', 'Repeticiones guardadas'],
  ['/replays/m1', 'Replay', 'Repetición'], ['/profile', 'Profile', 'Perfil'], ['/profile/u1', 'Profile', 'Perfil'],
  ['/achievements', 'Achievements', 'Logros'], ['/account', 'Account', 'Cuenta'], ['/settings', 'Settings', 'Ajustes'],
  ['/reset-password', 'Reset password', 'Restablecer contraseña'], ['/confirmed', 'Email confirmed', 'Correo confirmado'],
  ['/auth/callback', 'Signing in', 'Iniciando sesión'], ['/nope', 'Page not found', 'Página no encontrada'],
];

function signIn(): void {
  useUserStore.setState({ authChecked: true, isGuest: true, session: null });
}

afterEach(async () => {
  cleanup();
  useGameStore.getState().resetGame();
  await act(() => i18n.changeLanguage('en'));
});

describe('PageTitle', () => {
  it.each(ROUTES)('titles %s in English and Spanish', async (path, en, es) => {
    signIn();
    pathname = path;
    render(<PageTitle />);
    expect(document.title).toBe(`${en} · Ultimate Tic Tac Toe`);
    await act(() => i18n.changeLanguage('es'));
    expect(document.title).toBe(`${es} · Ultimate Tic Tac Toe`);
  });

  it('shows the sign-in title on a gated route without a session, and the plain name while checking', () => {
    pathname = '/friends';
    useUserStore.setState({ authChecked: false, isGuest: false, session: null });
    render(<PageTitle />);
    expect(document.title).toBe('Ultimate Tic Tac Toe');
    act(() => useUserStore.setState({ authChecked: true }));
    expect(document.title).toBe('Sign in · Ultimate Tic Tac Toe');
  });

  it('follows the turn while a match is active', () => {
    signIn();
    pathname = '/play';
    render(<PageTitle />);
    expect(document.title).toBe('Match · Ultimate Tic Tac Toe');
    act(() => useGameStore.getState().startLocalGame('Ana', 'Leo', timed(300, 3)));
    expect(document.title).toBe("X's Turn · Ultimate Tic Tac Toe");
    act(() => useGameStore.getState().makeMove(0, 0));
    expect(document.title).toBe("O's Turn · Ultimate Tic Tac Toe");
    act(() => useGameStore.getState().resignLocalGame());
    expect(document.title).toBe('Match · Ultimate Tic Tac Toe');
  });
});
