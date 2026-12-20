// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import '@/services/i18n';
import { NavFriends } from '../NavFriends';

afterEach(cleanup);

it('shows the compact empty state with an action that opens Friends', () => {
  const navigate = vi.fn();
  render(<NavFriends friends={[]} loading={false} error={null} onRetry={vi.fn()} navigate={navigate} />);
  expect(screen.getByTestId('empty-nav-friends')).toBeInTheDocument();
  expect(screen.queryByRole('heading')).toBeNull();
  fireEvent.click(within(screen.getByTestId('empty-nav-friends')).getByRole('button', { name: 'Add friend' }));
  expect(navigate).toHaveBeenCalledWith('friends');
});

it('shows a failure with Retry instead of the empty design', () => {
  const onRetry = vi.fn();
  render(<NavFriends friends={[]} loading={false} error="errors.offline" onRetry={onRetry} navigate={vi.fn()} />);
  expect(screen.queryByTestId('empty-nav-friends')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(onRetry).toHaveBeenCalled();
});
