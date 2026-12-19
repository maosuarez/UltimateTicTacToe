// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useGlobalShortcuts } from '../useGlobalShortcuts';
import { useStartShortcut } from '../useStartShortcut';

afterEach(() => { cleanup(); document.body.innerHTML = ''; });

function Start({ onStart }: { onStart: () => void }): React.ReactElement {
  useStartShortcut(true, onStart);
  return <><button>Ready</button><input aria-label="chat" /><div tabIndex={0} data-testid="plain">page</div></>;
}

function Global({ onNavigate, onToggleGuide }: { onNavigate: () => void; onToggleGuide: () => void }): React.ReactElement {
  useGlobalShortcuts({ enabled: true, onNavigate, onToggleGuide });
  return <button>Control</button>;
}

describe('Enter that starts a match', () => {
  it('belongs to a focused button, to a text field and to an open dialog', () => {
    const onStart = vi.fn();
    render(<Start onStart={onStart} />);
    screen.getByRole('button', { name: 'Ready' }).focus();
    fireEvent.keyDown(document.activeElement!, { key: 'Enter' });
    screen.getByLabelText('chat').focus();
    fireEvent.keyDown(document.activeElement!, { key: 'Enter' });
    const dialog = document.createElement('div');
    dialog.setAttribute('aria-modal', 'true');
    document.body.appendChild(dialog);
    screen.getByTestId('plain').focus();
    fireEvent.keyDown(document.activeElement!, { key: 'Enter' });
    expect(onStart).not.toHaveBeenCalled();
    dialog.remove();
    fireEvent.keyDown(document.activeElement!, { key: 'Enter' });
    expect(onStart).toHaveBeenCalledTimes(1);
  });
});

describe('global shortcuts next to controls', () => {
  it('leave Enter, Space and the arrow keys to the focused control, and stay out of text fields', () => {
    const onNavigate = vi.fn();
    const onToggleGuide = vi.fn();
    render(<><Global onNavigate={onNavigate} onToggleGuide={onToggleGuide} /><input aria-label="search" /></>);
    screen.getByRole('button', { name: 'Control' }).focus();
    for (const key of ['Enter', ' ', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Tab']) fireEvent.keyDown(document.activeElement!, { key });
    screen.getByLabelText('search').focus();
    for (const key of ['h', 'p', 'c', '?']) fireEvent.keyDown(document.activeElement!, { key });
    expect(onNavigate).not.toHaveBeenCalled();
    expect(onToggleGuide).not.toHaveBeenCalled();
  });

  it('lets the shortcuts guide, and no other dialog, be toggled with ?', () => {
    const onToggleGuide = vi.fn();
    render(<Global onNavigate={vi.fn()} onToggleGuide={onToggleGuide} />);
    const guide = document.createElement('div');
    guide.setAttribute('aria-modal', 'true');
    guide.setAttribute('data-shortcuts-guide', 'true');
    document.body.appendChild(guide);
    fireEvent.keyDown(guide, { key: '?' });
    expect(onToggleGuide).toHaveBeenCalledTimes(1);
    const other = document.createElement('div');
    other.setAttribute('aria-modal', 'true');
    document.body.appendChild(other);
    fireEvent.keyDown(other, { key: '?' });
    expect(onToggleGuide).toHaveBeenCalledTimes(1);
  });
});
