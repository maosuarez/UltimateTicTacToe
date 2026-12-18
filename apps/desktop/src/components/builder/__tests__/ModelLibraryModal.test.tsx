// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import '@/services/i18n';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { LocalModel } from '@/types/localModel.types';
import i18n from 'i18next';
import { ModelLibraryModal } from '../ModelLibraryModal';

const saved = (id: string, type: string): LocalModel => ({
  id, name: id, hash: id, savedAt: '2026-01-01T00:00:00Z', registeredRemotely: false,
  irJson: JSON.stringify({ version: 1, name: id, signed_by: null, root: 'r', nodes: [{ id: 'r', type }], edges: [] }),
});
const models = [saved('Usable', 'random_move'), saved('Old', 'minimax')];
const onDelete = vi.fn();
const onPlay = vi.fn(() => true);
const row = (name: string) => within(screen.getByText(name).closest('li') as HTMLElement);

beforeEach(async () => {
  await i18n.changeLanguage('en');
  render(<ModelLibraryModal open onClose={vi.fn()} models={models} hasBlocks={false} onOpen={vi.fn(() => true)} onPlay={onPlay} onDelete={onDelete} />);
});
afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe('ModelLibraryModal', () => {
  it('lists a retired model with its reason and no way to play it', () => {
    expect(row('Old').getByText(/uses removed block minimax/)).toBeInTheDocument();
    expect(row('Old').getByText('Retired')).toBeInTheDocument();
    expect(row('Old').queryByRole('button', { name: /Play|Open/ })).toBeNull();
    expect(row('Usable').queryByText('Retired')).toBeNull();
    fireEvent.click(row('Usable').getByRole('button', { name: /Play/ }));
    expect(onPlay).toHaveBeenCalledWith(models[0]);
  });

  it('exports the exact saved JSON of a retired model', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
    fireEvent.click(row('Old').getByRole('button', { name: 'Copy as JSON' }));
    await waitFor(() => expect(row('Old').getByRole('button', { name: 'Copied' })).toBeInTheDocument());
    expect(writeText).toHaveBeenCalledWith(models[1].irJson);
    vi.unstubAllGlobals();
  });

  it('deletes a retired model only after a second click', () => {
    fireEvent.click(row('Old').getByRole('button', { name: 'Delete Old' }));
    expect(onDelete).not.toHaveBeenCalled();
    fireEvent.click(row('Old').getByRole('button', { name: 'Delete Old' }));
    expect(onDelete).toHaveBeenCalledWith('Old');
  });
});
