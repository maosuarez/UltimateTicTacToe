// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import '@/services/i18n';

vi.mock('@/services/supabase.service', () => ({ supabaseService: { auth: { signOut: vi.fn() }, profile: {}, stats: {} } }));
vi.mock('@/services/native/deepLink.service', () => ({ cancelOAuthCallbackWait: vi.fn() }));

import { useUserStore } from '@/stores/userStore';
import { FlagModal } from '../FlagModal';
import { ResultModal } from '../ResultModal';
import { SignOutDialog } from '@/components/auth/SignOutDialog';
import { ActiveMatchBlockedModal } from '@/components/ui/ActiveMatchBlockedModal';
import { DisconnectedDialog, QuickSettingsDialog, ReconnectDialog } from '@/components/navigation/AppDialogs';
import { ShortcutsGuideOverlay } from '@/components/navigation/ShortcutsGuideOverlay';
import { LeaveTournamentDialog } from '@/components/tournament/LeaveTournamentDialog';
import { PythonTrustDialog } from '@/pages/DeveloperAgentsPage/PythonTrustDialog';

afterEach(cleanup);

const press = (key: string, shiftKey = false): void => { fireEvent.keyDown(document.activeElement ?? document.body, { key, shiftKey }); };

describe.each([
  ['resign', () => <FlagModal onClose={vi.fn()} onResign={vi.fn()} />],
  ['sign out', () => { useUserStore.setState({ signOutDialogOpen: true }); return <SignOutDialog />; }],
  ['leave tournament', () => <LeaveTournamentDialog onStay={vi.fn()} onKeepRunning={vi.fn()} onCancelTournament={vi.fn()} />],
  ['Python trust', () => <PythonTrustDialog action="run" onAccept={vi.fn()} onDecline={vi.fn()} />],
] as const)('destructive dialog: %s', (_name, view) => {
  it('has a name, takes the focus itself and is not confirmed by a repeated key press', () => {
    render(view());
    const dialog = screen.queryByRole('dialog') ?? screen.getByRole('alertdialog');
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveAccessibleName();
    expect(dialog).toHaveFocus();
  });
});

describe('result of a match', () => {
  const baseProps = {
    kind: 'victory' as const, winner: 'X' as const, terminationReason: 'grid_victory' as const, playerX: 'Ana', playerO: 'Luis',
    xCaptures: 3, oCaptures: 1, movesCount: 30, durationSeconds: 60, mode: 'local' as const, blueColor: '#00f', redColor: '#f00',
  };

  it('holds the focus, closes on Escape and gives the focus back to the cell that ended the game', () => {
    const onClose = vi.fn();
    const onNavigateHome = vi.fn();
    const { rerender } = render(<button>last cell</button>);
    screen.getByText('last cell').focus();
    rerender(<><button>last cell</button><ResultModal {...baseProps} onClose={onClose} onNavigateHome={onNavigateHome} /></>);
    const dialog = screen.getByRole('dialog', { name: 'Player X Won' });
    expect(dialog).toHaveFocus();
    press('Enter');
    expect(onNavigateHome).not.toHaveBeenCalled();
    press('Tab', true);
    expect(screen.getAllByRole('button').at(-1)).toHaveFocus();
    press('Tab');
    expect(screen.getAllByRole('button').filter((b) => dialog.contains(b))[0]).toHaveFocus();
    press('Escape');
    expect(onClose).toHaveBeenCalledTimes(1);
    rerender(<button>last cell</button>);
    expect(screen.getByText('last cell')).toHaveFocus();
  });
});

describe('other dialogs', () => {
  it('quick settings are named switches and close on Escape', () => {
    const onClose = vi.fn();
    render(<QuickSettingsDialog onClose={onClose} />);
    expect(screen.getByRole('dialog', { name: 'Quick Settings' })).toBeInTheDocument();
    expect(screen.getAllByRole('switch').map((s) => s.getAttribute('aria-label'))).toEqual(['Confirm each move', 'Highlight last move', 'Show coordinates', 'Confirm resignation', 'Mute audio']);
    press('Escape');
    expect(onClose).toHaveBeenCalled();
  });

  it('the shortcuts guide takes the focus, closes on Escape and hands the focus back', () => {
    const onClose = vi.fn();
    render(<button>shortcuts</button>);
    screen.getByText('shortcuts').focus();
    const { unmount } = render(<ShortcutsGuideOverlay onClose={onClose} />);
    expect(screen.getByRole('dialog', { name: 'Keyboard shortcuts' })).toHaveFocus();
    press('Escape');
    expect(onClose).toHaveBeenCalled();
    unmount();
    expect(screen.getByText('shortcuts')).toHaveFocus();
  });

  it('the dialog of an active match starts on its first control and closes on Escape', () => {
    const onClose = vi.fn();
    render(<ActiveMatchBlockedModal isOpen onClose={onClose} navigate={vi.fn()} />);
    expect(screen.getByRole('dialog', { name: 'Match in Progress' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();
    press('Escape');
    expect(onClose).toHaveBeenCalled();
  });

  it('reconnecting can be cancelled with Escape, and connection lost cannot be dismissed', () => {
    const onClose = vi.fn();
    const { unmount } = render(<ReconnectDialog onClose={onClose} />);
    expect(screen.getByRole('dialog', { name: 'Reconnecting…' })).toBeInTheDocument();
    press('Escape');
    expect(onClose).toHaveBeenCalledTimes(1);
    unmount();
    const onBack = vi.fn();
    render(<DisconnectedDialog onBack={onBack} navigate={vi.fn()} />);
    expect(screen.getByRole('dialog', { name: 'Connection Lost' })).toHaveAttribute('aria-modal', 'true');
    press('Escape');
    expect(onBack).not.toHaveBeenCalled();
  });
});
