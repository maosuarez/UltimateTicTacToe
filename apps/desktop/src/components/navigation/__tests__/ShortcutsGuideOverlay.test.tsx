// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { SHORTCUTS_GUIDE_TIMEOUT_MS, ShortcutsGuideOverlay } from '../ShortcutsGuideOverlay';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (k: string, o?: { defaultValue?: string }) => o?.defaultValue ?? k }),
}));

describe('ShortcutsGuideOverlay', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('lists the navigation hotkeys', () => {
    render(<ShortcutsGuideOverlay onClose={vi.fn()} />);
    expect(screen.getByRole('dialog')).toHaveTextContent('shortcuts.title');
    expect(screen.getByText('nav.home')).toBeInTheDocument();
    expect(screen.getByText('shortcuts.ctrl+,')).toBeInTheDocument();
  });

  it('auto-dismisses after 10 seconds', () => {
    const onClose = vi.fn();
    render(<ShortcutsGuideOverlay onClose={onClose} />);
    act(() => { vi.advanceTimersByTime(SHORTCUTS_GUIDE_TIMEOUT_MS - 1); });
    expect(onClose).not.toHaveBeenCalled();
    act(() => { vi.advanceTimersByTime(1); });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes on Escape without reaching page-level handlers', () => {
    const onClose = vi.fn();
    const pageHandler = vi.fn();
    document.addEventListener('keydown', pageHandler);
    render(<ShortcutsGuideOverlay onClose={onClose} />);
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(pageHandler).not.toHaveBeenCalled();
    document.removeEventListener('keydown', pageHandler);
  });

  it('closes on outside click but not on clicks inside the card', () => {
    const onClose = vi.fn();
    render(<ShortcutsGuideOverlay onClose={onClose} />);
    fireEvent.click(screen.getByRole('dialog'));
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('shortcuts-guide-backdrop'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
