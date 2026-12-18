// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import '@/services/i18n';
import { LeaveTournamentDialog } from '../LeaveTournamentDialog';

afterEach(cleanup);

it('offers to stay, keep the tournament running or cancel it', () => {
  const onStay = vi.fn();
  const onKeepRunning = vi.fn();
  const onCancelTournament = vi.fn();
  render(<LeaveTournamentDialog onStay={onStay} onKeepRunning={onKeepRunning} onCancelTournament={onCancelTournament} />);

  fireEvent.click(screen.getByRole('button', { name: 'Keep it running' }));
  expect(onKeepRunning).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole('button', { name: 'Cancel tournament' }));
  expect(onCancelTournament).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole('button', { name: 'Stay here' }));
  fireEvent.keyDown(window, { key: 'Escape' });
  expect(onStay).toHaveBeenCalledTimes(2);
});
