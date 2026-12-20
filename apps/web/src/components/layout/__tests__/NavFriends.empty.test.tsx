import '@testing-library/jest-dom/vitest';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import '@/services/i18n';
import { NavFriends } from '../NavFriends';

const push = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));

afterEach(() => { cleanup(); vi.clearAllMocks(); });

it('shows the compact empty state, without a heading, and the action opens Friends', () => {
  const onNavigate = vi.fn();
  render(<NavFriends friends={[]} loading={false} onNavigate={onNavigate} />);
  const empty = screen.getByTestId('empty-nav-friends');
  expect(empty.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  expect(screen.queryByRole('heading')).toBeNull();
  fireEvent.click(within(empty).getByRole('button', { name: 'Add friend' }));
  expect(push).toHaveBeenCalledWith('/friends');
  expect(onNavigate).toHaveBeenCalled();
});

it('shows a failure with Retry instead of the empty design', () => {
  const onRetry = vi.fn();
  render(<NavFriends friends={[]} loading={false} error="errors.offline" onRetry={onRetry} />);
  expect(screen.queryByTestId('empty-nav-friends')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(onRetry).toHaveBeenCalled();
});
