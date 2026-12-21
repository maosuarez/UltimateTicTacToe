// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { UseAdminDownloadsResult } from '@/hooks/useAdminDownloads';
import type { UseAdminUsersResult } from '@/hooks/useAdminUsers';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (k: string, o?: Record<string, unknown>) => (o && 'page' in o ? `${k}:${String(o.page)}/${String(o.pages)}` : k),
  }),
}));

const c = (total: number, last30d: number) => ({ total, last30d });
let downloads: UseAdminDownloadsResult;
let users: UseAdminUsersResult;
vi.mock('@/hooks/useAdminDownloads', () => ({ useAdminDownloads: () => downloads }));
vi.mock('@/hooks/useAdminUsers', () => ({ useAdminUsers: () => users }));
vi.mock('@/hooks/useAdminUsage', () => ({
  useAdminUsage: () => ({
    usage: {
      registeredUsers: c(10, 2), guestUsers: c(4, 1), finishedMatches: c(200, 30),
      registeredModels: c(7, 3), tournamentResults: c(2, 0), onlineTournaments: c(1, 1),
    },
    loading: false, error: null, refresh: vi.fn(),
  }),
}));

import { AdminDownloadsPanel } from '../AdminDownloadsPanel';
import { AdminUsageMetricsPanel } from '../AdminUsageMetricsPanel';
import { AdminUsersPanel } from '../AdminUsersPanel';

const clicks = { total: 12, last30d: 5, byPlatform: { windows: c(8, 3), macos: c(3, 1), linux: c(1, 1) } };
const row = (testId: string) => within(screen.getByTestId(testId));

afterEach(cleanup);

describe('AdminDownloadsPanel', () => {
  const base: UseAdminDownloadsResult = {
    clicks, github: null, githubTotal: null, githubUnavailable: false, loading: false, error: null, refresh: vi.fn(),
  };

  it('shows click totals, the platform breakdown and GitHub counts', () => {
    downloads = {
      ...base,
      github: [{ tag: 'v1', name: 'v1', publishedAt: null, total: 40, assets: [{ name: 'a.zip', downloads: 40 }] }],
      githubTotal: 40,
    };
    render(<AdminDownloadsPanel />);

    expect(row('count-all').getByText('12')).toBeInTheDocument();
    expect(row('count-all').getByText('5')).toBeInTheDocument();
    expect(row('count-windows').getByText('8')).toBeInTheDocument();
    expect(row('count-linux').getAllByText('1')).toHaveLength(2);
    expect(row('github-total').getByText('40')).toBeInTheDocument();
    expect(screen.getByText('a.zip')).toBeInTheDocument();
    expect(screen.queryByTestId('github-unavailable')).toBeNull();
  });

  it('keeps the click numbers and says GitHub is unavailable when it failed', () => {
    downloads = { ...base, githubUnavailable: true };
    render(<AdminDownloadsPanel />);

    expect(row('count-all').getByText('12')).toBeInTheDocument();
    expect(screen.getByTestId('github-unavailable')).toHaveTextContent('settings.admin.downloads.githubUnavailable');
  });

  it('shows the NOT_ADMIN notice', () => {
    downloads = { ...base, clicks: null, error: 'errors.admin.notAdmin' };
    render(<AdminDownloadsPanel />);

    expect(screen.getByRole('alert')).toHaveTextContent('settings.admin.notAdmin');
  });
});

describe('AdminUsageMetricsPanel', () => {
  it('shows every total and last-30-days count', () => {
    render(<AdminUsageMetricsPanel />);

    expect(row('count-registeredUsers').getByText('10')).toBeInTheDocument();
    expect(row('count-guestUsers').getByText('4')).toBeInTheDocument();
    expect(row('count-finishedMatches').getByText('200')).toBeInTheDocument();
    expect(row('count-finishedMatches').getByText('30')).toBeInTheDocument();
    expect(row('count-registeredModels').getByText('7')).toBeInTheDocument();
    expect(row('count-onlineTournaments').getAllByText('1')).toHaveLength(2);
  });
});

describe('AdminUsersPanel', () => {
  const make = (over: Partial<UseAdminUsersResult>): UseAdminUsersResult => ({
    page: {
      total: 120,
      rows: [{ userId: 'u1', username: 'maosuarez', displayName: null, createdAt: '2026-09-18T00:00:00Z', rating: 1035, matchesPlayed: 13, modelsRegistered: 1 }],
    },
    loading: false, error: null, search: '', includeGuests: false, pageIndex: 0, pageCount: 3,
    setSearch: vi.fn(), setIncludeGuests: vi.fn(), nextPage: vi.fn(), prevPage: vi.fn(),
    ...over,
  });

  it('lists users and wires search and the guest toggle', () => {
    users = make({});
    render(<AdminUsersPanel />);

    expect(screen.getByText('maosuarez')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('settings.admin.users.search'), { target: { value: 'ma' } });
    expect(users.setSearch).toHaveBeenCalledWith('ma');
    fireEvent.click(screen.getByRole('checkbox'));
    expect(users.setIncludeGuests).toHaveBeenCalledWith(true);
  });

  it('pages with Previous disabled on the first page and Next disabled on the last', () => {
    users = make({});
    const { unmount } = render(<AdminUsersPanel />);
    expect(screen.getByTestId('users-page')).toHaveTextContent('settings.admin.users.page:1/3');
    expect(screen.getByText('settings.admin.users.prev')).toBeDisabled();
    fireEvent.click(screen.getByText('settings.admin.users.next'));
    expect(users.nextPage).toHaveBeenCalled();
    unmount();

    users = make({ pageIndex: 2 });
    render(<AdminUsersPanel />);
    expect(screen.getByText('settings.admin.users.next')).toBeDisabled();
    fireEvent.click(screen.getByText('settings.admin.users.prev'));
    expect(users.prevPage).toHaveBeenCalled();
  });
});
