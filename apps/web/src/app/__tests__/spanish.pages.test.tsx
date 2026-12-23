// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { setAppLanguage } from '@/services/i18n';
import { useSettingsStore } from '@/stores/settingsStore';
import type { FriendWithStatus } from '@/types/friends.types';
import type { RemoteMatch } from '@/types/match.types';

const { getMatch, getMatchMoves, push } = vi.hoisted(() => ({ getMatch: vi.fn(), getMatchMoves: vi.fn(), push: vi.fn() }));
vi.mock('next/navigation', () => ({ useParams: () => ({ matchId: 'm1' }), useRouter: () => ({ push }), usePathname: () => '/' }));
vi.mock('next/link', () => ({ default: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a> }));
vi.mock('@/services/supabase.service', () => ({
  isSupabaseConfigured: () => true,
  supabaseService: { matches: { getMatch, getMatchMoves }, downloads: { record: vi.fn() }, profile: { checkUsernameAvailable: vi.fn() } },
}));
vi.mock('@/hooks/usePlayNow', () => ({ usePlayNow: () => vi.fn() }));
vi.mock('@/hooks/useAuthSession', () => ({
  useAuthSession: () => ({ session: { userId: 'u', email: 'a@b.co', isAnonymous: false, emailConfirmed: true }, configured: true, isGuest: false, loading: false, error: null, signOut: vi.fn(), signIn: vi.fn(), signUp: vi.fn() }),
}));
vi.mock('@/hooks/usePlayerName', () => ({ usePlayerName: () => 'nova' }));
vi.mock('@/hooks/useCurrentUser', () => ({ useCurrentUser: () => ({ profile: null }) }));
const matches: RemoteMatch[] = [];
vi.mock('@/hooks/useMatchHistory', () => ({ useMatchHistory: () => ({ matches, loading: false, error: null, refresh: vi.fn() }) }));
let friends: FriendWithStatus[] = [];
vi.mock('@/hooks/useFriends', () => ({
  useFriends: () => ({ friends, requests: [], sentRequests: [], suggested: [], onlineCount: 0, awayCount: 0, offlineCount: 0, loading: false, error: null, refresh: vi.fn(), sendRequest: vi.fn().mockRejectedValue({ code: 'USER_NOT_FOUND', message: 'No player named "x"' }), acceptRequest: vi.fn(), rejectRequest: vi.fn(), cancelRequest: vi.fn(), removeFriend: vi.fn() }),
}));
let release: unknown = { version: '1.2.0', tagName: 'v1.2.0', publishedAt: '2026-12-01T12:00:00Z', notes: null, downloads: [{ name: 'app.exe', size: 12.34 * 1024 * 1024, platform: 'windows-x86_64', url: '/d' }] };
vi.mock('@/hooks/useLatestRelease', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/hooks/useLatestRelease')>()),
  useLatestRelease: () => ({ release, loading: false, error: null }),
}));

import AccountPage from '../account/page';
import FriendsPage from '../friends/page';
import HistoryPage from '../history/page';
import ReplayPage from '../replays/[matchId]/page';
import SettingsPage from '../settings/page';
import { DesktopInstallBanner } from '@/components/home/DesktopInstallBanner';
import { ProfileBody } from '@/components/profile/ProfileBody';

beforeEach(async () => {
  await setAppLanguage('es');
  useSettingsStore.setState({ language: 'es', languageChosen: true });
  Element.prototype.scrollIntoView = vi.fn();
  friends = [];
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (Windows NT 10.0; Win64; x64)');
});
afterEach(async () => { cleanup(); vi.restoreAllMocks(); localStorage.clear(); await setAppLanguage('en'); });

describe('settings in Spanish', () => {
  it('translates every section', () => {
    render(<SettingsPage />);
    expect(screen.getByRole('heading', { name: 'Apariencia' })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Modo' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Azul' })).toBeInTheDocument();
    for (const [tab, heading] of [['Audio', 'Audio'], ['Juego', 'Juego'], ['Accesibilidad', 'Accesibilidad'], ['Cuenta', 'Cuenta'], ['Aplicación', 'Aplicación'], ['Desarrollador', 'Desarrollador']] as const) {
      fireEvent.click(screen.getByRole('tab', { name: tab }));
      expect(screen.getByRole('heading', { level: 1, name: heading })).toBeInTheDocument();
    }
  });

  it('application section: dates, sizes and downloads in Spanish', () => {
    render(<SettingsPage />);
    fireEvent.click(screen.getByRole('tab', { name: 'Aplicación' }));
    expect(screen.getByText('Última versión')).toBeInTheDocument();
    expect(screen.getByText(/^v1\.2\.0 · 1 dic 2026$/)).toBeInTheDocument();
    expect(screen.getByText(/app\.exe · 12,3\s?MB/)).toBeInTheDocument();
    expect(screen.getByText('Descargar para Windows')).toBeInTheDocument();
  });

  it('volume text uses the language percent format', () => {
    render(<SettingsPage />);
    fireEvent.click(screen.getByRole('tab', { name: 'Audio' }));
    expect(screen.getByText(/Principal · 70\s%/)).toBeInTheDocument();
    expect(screen.getByRole('slider', { name: 'Volumen Principal' })).toBeInTheDocument();
  });

  it('switching the language retranslates what is on screen', async () => {
    render(<SettingsPage />);
    fireEvent.click(screen.getByRole('button', { name: 'English' }));
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Appearance' })).toBeInTheDocument());
    expect(useSettingsStore.getState().languageChosen).toBe(true);
  });
});

const done: RemoteMatch = {
  id: 'm1', mode: 'online', playerXId: 'u', playerOId: 'r', playerXName: 'Ana', playerOName: 'Leo', result: 'x_wins',
  totalMoves: 1, durationSeconds: 307, startedAt: '2026-05-01T10:00:00Z', endedAt: '2026-05-01T10:05:00Z', createdAt: '2026-05-01T10:00:00Z',
} as RemoteMatch;

describe('friends, history, account, replay and profile in Spanish', () => {
  it('friends: add form and a service error that follows the language', async () => {
    render(<FriendsPage />);
    expect(screen.getByRole('heading', { name: 'Mis amigos' })).toBeInTheDocument();
    expect(screen.getByLabelText('Buscar amigos')).toHaveAttribute('placeholder', 'Buscar amigos…');
    expect(screen.getByText('No hay solicitudes pendientes')).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: 'Agregar amigo' })[0]);
    fireEvent.change(screen.getByLabelText('Nombre de usuario'), { target: { value: 'x' } });
    fireEvent.click(screen.getByRole('button', { name: /Enviar solicitud/ }));
    expect(await screen.findByText('Ningún jugador tiene ese nombre de usuario.')).toBeInTheDocument();
    await act(async () => { await setAppLanguage('en'); });
    expect(screen.getByText('No player has that username.')).toBeInTheDocument();
  });

  it('history: result, mode, plural count, date and accessible name', () => {
    matches.splice(0, matches.length, done, { ...done, id: 'm2' });
    render(<HistoryPage />);
    expect(screen.getByText('2 partidas')).toBeInTheDocument();
    expect(screen.getAllByText('Victoria')).toHaveLength(2);
    expect(screen.getAllByText('En línea')[0]).toBeInTheDocument();
    expect(screen.getAllByText('1 de mayo de 2026')[0]).toBeInTheDocument();
    expect(screen.getAllByText('1 may 2026')[0]).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Ver repetición contra Leo' })).toHaveLength(2);
    matches.length = 0;
  });

  it('account: signed-in view lists matches with translated result and mode', async () => {
    (await import('@/services/supabase.service')).supabaseService.matches.getUserMatches = vi.fn().mockResolvedValue([done]);
    render(<AccountPage />);
    expect(screen.getByText('Sesión iniciada como a@b.co')).toBeInTheDocument();
    expect(await screen.findByText('Ana vs Leo — Gana X (En línea, 1 movimiento)')).toBeInTheDocument();
  });

  it('replay detail: panels, controls, date and move counter', async () => {
    getMatch.mockResolvedValue({ ...done, totalMoves: 2 });
    getMatchMoves.mockResolvedValue([
      { id: 1, matchId: 'm1', moveNumber: 1, player: 'x', macroRow: 1, macroCol: 1, microRow: 0, microCol: 0, timestampMs: 0 },
    ]);
    render(<ReplayPage />);
    expect(await screen.findByText('REPETICIÓN')).toBeInTheDocument();
    expect(screen.getByText('Movimiento actual')).toBeInTheDocument();
    expect(screen.getByText('Estado inicial del tablero')).toBeInTheDocument();
    for (const title of ['Inicio', 'Movimiento anterior', 'Reproducir', 'Movimiento siguiente', 'Final']) expect(screen.getByTitle(title)).toBeInTheDocument();
    expect(screen.getByText(/EN LÍNEA · 1 may 2026 · 05:07/)).toBeInTheDocument();
    expect(screen.getByText('Movimiento', { exact: false, selector: 'span' })).toBeInTheDocument();
  });

  it('replay detail: a failed request is explained in Spanish', async () => {
    getMatch.mockRejectedValue({ code: 'PGRST116', message: 'raw' });
    render(<ReplayPage />);
    expect(await screen.findByText('Esta partida no existe o ya no está disponible.')).toBeInTheDocument();
    getMatch.mockRejectedValue({ code: 'UNKNOWN', message: 'raw db text' });
    cleanup();
    render(<ReplayPage />);
    expect(await screen.findByText('Error al cargar la repetición: Algo salió mal. Inténtalo de nuevo.')).toBeInTheDocument();
  });

  it('profile: stats, record and member since', () => {
    const profile = { id: 'u', username: 'ana', displayName: 'ana', avatarUrl: null, countryCode: null, bio: null, rating: 1200, createdAt: '2025-01-02T00:00:00Z', updatedAt: '' };
    const stats = { userId: 'u', totalMatches: 4, wins: 2, losses: 1, draws: 1, winStreak: 2, bestWinStreak: 2, totalMoves: 0, averageMoveTimeMs: 0, lastMatchAt: null, updatedAt: '' };
    render(<ProfileBody profile={profile} stats={stats} isSelf friendRequestButton={null} />);
    expect(screen.getByText('Miembro desde 2025')).toBeInTheDocument();
    expect(screen.getByText('2 V · 1 D · 1 E')).toBeInTheDocument();
    expect(screen.getByText(/^50\s%$/)).toBeInTheDocument();
    expect(screen.getAllByText('Próximamente')).toHaveLength(2);
    expect(screen.getByRole('button', { name: /Editar Perfil/ })).toBeDisabled();
  });

  it('desktop banner: copy, features and download buttons', async () => {
    localStorage.clear();
    render(<DesktopInstallBanner />);
    const banner = await screen.findByRole('region', { name: 'Aplicación de escritorio' });
    expect(within(banner).getByText('Consigue Ultimate Tic Tac Toe completo en tu computador')).toBeInTheDocument();
    expect(within(banner).getByRole('list', { name: 'Funciones de escritorio' })).toBeInTheDocument();
    expect(within(banner).getByText('Torneos sin conexión')).toBeInTheDocument();
    expect(within(banner).getByRole('link', { name: /Descargar para Windows/ })).toBeInTheDocument();
    expect(within(banner).getByRole('link', { name: /Todas las plataformas/ })).toBeInTheDocument();
    expect(within(banner).getByRole('button', { name: 'Cerrar el aviso de la aplicación de escritorio' })).toBeInTheDocument();
  });
});
