// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

vi.mock('react-i18next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-i18next')>()),
  useTranslation: () => ({ t: (k: string) => k }),
}));
vi.mock('@/services/updater.service', () => ({
  checkForUpdate: vi.fn(), getCurrentVersion: vi.fn(), relaunchApp: vi.fn(),
}));

import { resetUpdaterStore, useUpdaterStore } from '@/stores/updaterStore';
import { UpdateBanner, summarizeNotes } from '../UpdateBanner';

const NOTES = '## What changed\n- Faster AI engine\n- Fixed result modal';
const installUpdate = vi.fn(async () => {});

function setAvailable(overrides: Partial<ReturnType<typeof useUpdaterStore.getState>> = {}) {
  useUpdaterStore.setState({ status: 'available', latestVersion: '1.4.0', notes: NOTES, installUpdate, ...overrides });
}

beforeEach(() => {
  resetUpdaterStore();
  installUpdate.mockClear();
});
afterEach(cleanup);

describe('UpdateBanner', () => {
  it('renders nothing when no update is available', () => {
    useUpdaterStore.setState({ status: 'up-to-date' });
    render(<UpdateBanner />);
    expect(screen.queryByTestId('update-banner')).toBeNull();
  });

  it('renders the prompt, version and changelog summary when an update is available', () => {
    setAvailable();
    render(<UpdateBanner />);
    expect(screen.getByText('updateBanner.title')).toBeInTheDocument();
    expect(screen.getByText('updateBanner.cta')).toBeInTheDocument();
    expect(screen.getByText('What changed')).toBeInTheDocument();
  });

  it('expands to the full changelog', () => {
    setAvailable();
    render(<UpdateBanner />);
    fireEvent.click(screen.getByText('updateBanner.showChanges'));
    expect(screen.getByText(/Faster AI engine/)).toBeInTheDocument();
    expect(screen.getByText('updateBanner.hideChanges')).toHaveAttribute('aria-expanded', 'true');
  });

  it('starts the one-click update', () => {
    setAvailable();
    render(<UpdateBanner />);
    fireEvent.click(screen.getByText('updateBanner.updateNow'));
    expect(installUpdate).toHaveBeenCalledTimes(1);
  });

  it('hides on dismiss', () => {
    setAvailable();
    render(<UpdateBanner />);
    fireEvent.click(screen.getByText('updateBanner.later'));
    expect(useUpdaterStore.getState().bannerDismissed).toBe(true);
    expect(screen.queryByTestId('update-banner')).toBeNull();
  });

  it('shows the progress bar while downloading and hides the actions', () => {
    setAvailable({ status: 'downloading', progress: 42 });
    render(<UpdateBanner />);
    expect(screen.getByTestId('update-progress')).toBeInTheDocument();
    expect(screen.getByText(/42%/)).toBeInTheDocument();
    expect(screen.queryByText('updateBanner.updateNow')).toBeNull();
  });

  it('offers a retry after a failed install', () => {
    setAvailable({ status: 'error', error: 'errors.generic' });
    render(<UpdateBanner />);
    expect(screen.getByText('updateBanner.failed')).toBeInTheDocument();
    fireEvent.click(screen.getByText('updateBanner.retry'));
    expect(installUpdate).toHaveBeenCalledTimes(1);
  });
});

describe('summarizeNotes', () => {
  it('returns null for empty notes', () => {
    expect(summarizeNotes(null)).toEqual({ summary: null, hasMore: false });
  });

  it('uses the first line and flags more content', () => {
    expect(summarizeNotes('- Only change')).toEqual({ summary: 'Only change', hasMore: false });
    expect(summarizeNotes(NOTES)).toEqual({ summary: 'What changed', hasMore: true });
  });

  it('truncates long single lines', () => {
    const { summary, hasMore } = summarizeNotes('a'.repeat(200));
    expect(summary).toHaveLength(150);
    expect(hasMore).toBe(true);
  });
});
