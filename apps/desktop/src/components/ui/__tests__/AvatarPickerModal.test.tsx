// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

vi.mock('react-i18next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-i18next')>()),
  useTranslation: () => ({ t: (k: string) => k }),
}));

import { AvatarPickerModal } from '../AvatarPickerModal';

afterEach(() => {
  cleanup();
});

describe('AvatarPickerModal', () => {
  it('renders nothing when closed', () => {
    render(<AvatarPickerModal isOpen={false} avatarUrl={null} displayName="Jordan" onClose={vi.fn()} onSave={vi.fn()} />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('selecting a preset persists it via onSave and closes the modal', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();
    render(<AvatarPickerModal isOpen avatarUrl={null} displayName="Jordan" onClose={onClose} onSave={onSave} />);

    fireEvent.click(screen.getByLabelText('cyber-1'));

    expect(onSave).toHaveBeenCalledWith('preset:cyber-1');
    await vi.waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it('shows the current preset as selected', () => {
    render(<AvatarPickerModal isOpen avatarUrl="preset:mascot-2" displayName="Jordan" onClose={vi.fn()} onSave={vi.fn()} />);
    expect(screen.getByLabelText('mascot-2')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByLabelText('cyber-1')).toHaveAttribute('aria-pressed', 'false');
  });

  it('rejects a non-http(s) custom URL with an inline error', () => {
    render(<AvatarPickerModal isOpen avatarUrl={null} displayName="Jordan" onClose={vi.fn()} onSave={vi.fn()} />);

    fireEvent.change(screen.getByLabelText('profile.avatarPicker.customUrlLabel'), { target: { value: 'ftp://evil.example' } });
    fireEvent.click(screen.getByText('profile.avatarPicker.apply'));

    expect(screen.getByText('profile.avatarPicker.customUrlInvalid')).toBeInTheDocument();
  });

  it('applies a valid http(s) custom URL', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(<AvatarPickerModal isOpen avatarUrl={null} displayName="Jordan" onClose={vi.fn()} onSave={onSave} />);

    fireEvent.change(screen.getByLabelText('profile.avatarPicker.customUrlLabel'), { target: { value: 'https://example.com/me.png' } });
    fireEvent.click(screen.getByText('profile.avatarPicker.apply'));

    await vi.waitFor(() => expect(onSave).toHaveBeenCalledWith('https://example.com/me.png'));
  });

  it('shows an inline error when persisting fails', async () => {
    const onSave = vi.fn().mockRejectedValue(new Error('Network error'));
    render(<AvatarPickerModal isOpen avatarUrl={null} displayName="Jordan" onClose={vi.fn()} onSave={onSave} />);

    fireEvent.click(screen.getByLabelText('cyber-1'));

    // A raw message never reaches the screen: it becomes the generic key (t echoes keys here).
    expect(await screen.findByText('errors.generic')).toBeInTheDocument();
    expect(screen.queryByText('Network error')).toBeNull();
  });

  it('offers to remove an existing avatar', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(<AvatarPickerModal isOpen avatarUrl="preset:cyber-1" displayName="Jordan" onClose={vi.fn()} onSave={onSave} />);

    fireEvent.click(screen.getByText('profile.avatarPicker.remove'));

    expect(onSave).toHaveBeenCalledWith(null);
  });
});

describe('AvatarPickerModal failures', () => {
  it('translates a failure key from the store instead of showing it raw', async () => {
    const onSave = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));
    render(<AvatarPickerModal isOpen avatarUrl={null} displayName="Jordan" onClose={vi.fn()} onSave={onSave} />);

    fireEvent.click(screen.getByLabelText('cyber-1'));

    // t is mocked to echo the key, so the text is the key of the translated message.
    await vi.waitFor(() => expect(screen.getByText('errors.offline')).toBeInTheDocument());
  });
});
