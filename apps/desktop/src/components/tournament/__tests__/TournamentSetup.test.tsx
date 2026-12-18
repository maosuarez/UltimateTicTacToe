// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { LocalModel } from '@/types/localModel.types';

const models: LocalModel[] = ['a', 'b', 'c', 'd'].map((id) => ({
  id, name: id.toUpperCase(), hash: id, savedAt: '2026-01-01T00:00:00Z', irJson: '{}', registeredRemotely: false,
}));
const retired: LocalModel = {
  ...models[0], id: 'old', name: 'Old', hash: 'old',
  irJson: JSON.stringify({ version: 1, signed_by: { user_id: 'u' }, nodes: [{ id: 'r', type: 'win_or_block' }] }),
};
vi.mock('@/hooks/useLocalModels', () => ({ useLocalModels: () => ({ models: [...models, retired], retryRegistration: vi.fn() }) }));
vi.mock('@/services/transport/localTransport', () => ({ isTauri: () => true }));
const start = vi.fn();
vi.mock('@/stores/tournamentStore', () => ({
  useTournamentStore: (selector: (s: { error: null; start: typeof start }) => unknown) => selector({ error: null, start }),
}));

import { TournamentSetup } from '../TournamentSetup';
import { useTournamentSetup } from '@/hooks/useTournamentSetup';

const Harness = () => <TournamentSetup setup={useTournamentSetup()} />;

beforeEach(() => start.mockReset());
afterEach(cleanup);

describe('TournamentSetup series length', () => {
  it('previews the total games for the selection and starts with the chosen series length', () => {
    render(<Harness />);
    for (const name of ['A', 'B', 'C', 'D']) fireEvent.click(screen.getByLabelText(`Select ${name}`));
    expect(screen.getByLabelText(/Games per pairing/)).toHaveValue(10);
    expect(screen.getByTestId('series-preview')).toHaveTextContent('60 games will be played');

    fireEvent.change(screen.getByLabelText(/Games per pairing/), { target: { value: '20' } });
    expect(screen.getByTestId('series-preview')).toHaveTextContent('120 games will be played');

    fireEvent.click(screen.getByRole('button', { name: /Start tournament/ }));
    expect(start).toHaveBeenCalledWith(models, 20);
  });

  it('cannot start with fewer than 10 games per pairing', () => {
    render(<Harness />);
    fireEvent.click(screen.getByLabelText('Select A'));
    fireEvent.click(screen.getByLabelText('Select B'));
    fireEvent.change(screen.getByLabelText(/Games per pairing/), { target: { value: '9' } });

    expect(screen.getByRole('button', { name: /Start tournament/ })).toBeDisabled();
    expect(screen.getByTestId('selection-hint')).toHaveTextContent(/from 10 to 100/);
    fireEvent.click(screen.getByRole('button', { name: /Start tournament/ }));
    expect(start).not.toHaveBeenCalled();
  });

  it('lists a retired model that cannot be selected or registered', () => {
    render(<Harness />);
    expect(screen.getByLabelText('Select Old')).toBeDisabled();
    expect(screen.queryByRole('button', { name: /Register online/ })).toBeNull();
  });
});
