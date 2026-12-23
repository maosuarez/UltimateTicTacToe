// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import '@/services/i18n';
import type { FriendRequest } from '@/types/friends.types';
import type { UserProfile } from '@/types/user.types';
import { ReceivedRequests, SentRequests } from '../RequestCards';
import { SuggestedList } from '../SuggestedList';

const request = (id: string, username: string): FriendRequest =>
  ({ friendship: { id }, profile: { id: username, username, rating: 1000 }, mutualCount: 0 }) as FriendRequest;

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

it('separates received requests, to answer, from sent ones, pending', () => {
  const onAccept = vi.fn();
  render(
    <>
      <ReceivedRequests requests={[request('r1', 'ada')]} onAccept={onAccept} onDecline={vi.fn()} />
      <SentRequests requests={[request('s1', 'grace')]} onCancel={vi.fn()} />
    </>,
  );
  const received = within(screen.getByRole('region', { name: 'Requests received' }));
  const sent = within(screen.getByRole('region', { name: 'Requests sent' }));
  fireEvent.click(received.getByRole('button', { name: 'Accept' }));
  expect(onAccept).toHaveBeenCalledWith('r1');
  expect(sent.getByText('grace')).toBeInTheDocument();
  expect(sent.getByText('Pending')).toBeInTheDocument();
  expect(sent.queryByRole('button', { name: 'Accept' })).toBeNull();
});

it('says why a sent request could not be canceled', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const onCancel = vi.fn().mockRejectedValue(new Error('boom'));
  render(<SentRequests requests={[request('s1', 'grace')]} onCancel={onCancel} />);
  fireEvent.click(screen.getByRole('button', { name: 'Cancel request to grace' }));
  expect(onCancel).toHaveBeenCalledWith('s1');
  expect(await screen.findByRole('alert')).not.toHaveTextContent('boom');
  expect(screen.getByRole('button', { name: 'Cancel request to grace' })).toBeEnabled();
});

it('does not let a suggested player be added twice while the request is on its way', async () => {
  let finish: () => void = () => {};
  const onAdd = vi.fn(() => new Promise<void>((resolve) => { finish = resolve; }));
  render(<SuggestedList suggested={[{ id: 'p1', username: 'ada', rating: 1000 } as UserProfile]} onAdd={onAdd} />);
  const add = screen.getByRole('button', { name: 'Add ada' });
  fireEvent.click(add);
  fireEvent.click(add);
  expect(onAdd).toHaveBeenCalledTimes(1);
  finish();
  await waitFor(() => expect(add).toBeEnabled());
});
