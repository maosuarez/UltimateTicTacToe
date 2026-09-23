// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

vi.mock('react-i18next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-i18next')>()),
  useTranslation: () => ({ t: (k: string, o?: { defaultValue?: string }) => o?.defaultValue ?? k }),
}));
vi.mock('@/hooks/useAppUpdater', () => ({
  useAppUpdater: () => ({
    status: 'idle', currentVersion: '0.0.0', latestVersion: null, notes: null, progress: 0, error: null,
    checkForUpdate: vi.fn(), installUpdate: vi.fn(),
  }),
}));
let isAdmin: boolean | null = null;
vi.mock('@/hooks/useAdmin', () => ({ useAdmin: () => ({ isAdmin }) }));
vi.mock('@/components/settings/admin/AdminSection', () => ({ AdminSection: () => <div data-testid="admin-section" /> }));

import { ViewSettings } from '../SettingsPage';

const renderSettings = () => render(<ViewSettings navigate={vi.fn()} blueColor="#00f" />);

afterEach(cleanup);

describe('ViewSettings admin section', () => {
  it('lists Admin for an admin and opens it', () => {
    isAdmin = true;
    renderSettings();

    fireEvent.click(screen.getByText('settings.sections.admin'));

    expect(screen.getByTestId('admin-section')).toBeInTheDocument();
  });

  it.each([['a non-admin', false], ['a pending check', null]] as const)('hides Admin for %s', (_label, value) => {
    isAdmin = value;
    renderSettings();

    expect(screen.queryByText('settings.sections.admin')).toBeNull();
    expect(screen.queryByTestId('admin-section')).toBeNull();
  });

  it('leaves the Admin section when admin access goes away', () => {
    isAdmin = true;
    const { rerender } = renderSettings();
    fireEvent.click(screen.getByText('settings.sections.admin'));

    isAdmin = false;
    rerender(<ViewSettings navigate={vi.fn()} blueColor="#00f" />);

    expect(screen.queryByTestId('admin-section')).toBeNull();
  });
});
