// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

vi.mock('react-i18next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-i18next')>()),
  useTranslation: () => ({ t: (k: string) => k }),
}));

import { defaultAvatarId } from '@ultimate-tricki/ui/avatars';
import { AvatarPickerModal } from '../AvatarPickerModal';

afterEach(() => {
  cleanup();
});

describe('AvatarPickerModal', () => {
  it('renders nothing when closed', () => {
    render(<AvatarPickerModal isOpen={false} avatarUrl={null} userId="u1" onClose={vi.fn()} onSave={vi.fn()} />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('selecting a preset persists it via onSave and closes the modal', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();
    render(<AvatarPickerModal isOpen avatarUrl={null} userId="u1" onClose={onClose} onSave={onSave} />);

    fireEvent.click(screen.getByLabelText('profile.avatarPicker.names.wolf'));

    expect(onSave).toHaveBeenCalledWith('preset:wolf');
    await vi.waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it('shows the current preset as selected', () => {
    render(<AvatarPickerModal isOpen avatarUrl="preset:knight" userId="u1" onClose={vi.fn()} onSave={vi.fn()} />);
    expect(screen.getByLabelText('profile.avatarPicker.names.knight')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByLabelText('profile.avatarPicker.names.wolf')).toHaveAttribute('aria-pressed', 'false');
  });

  it('shows the starting figure of an account that never chose one, and no way to use other pictures', () => {
    render(<AvatarPickerModal isOpen avatarUrl={null} userId="u1" onClose={vi.fn()} onSave={vi.fn()} />);
    const pressed = screen.getAllByRole('button', { pressed: true });
    expect(pressed).toHaveLength(1);
    expect(pressed[0]).toHaveAccessibleName(`profile.avatarPicker.names.${defaultAvatarId('u1')}`);
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  it('shows an inline error when persisting fails', async () => {
    const onSave = vi.fn().mockRejectedValue(new Error('Network error'));
    render(<AvatarPickerModal isOpen avatarUrl={null} userId="u1" onClose={vi.fn()} onSave={onSave} />);

    fireEvent.click(screen.getByLabelText('profile.avatarPicker.names.wolf'));

    // A raw message never reaches the screen: it becomes the generic key (t echoes keys here).
    expect(await screen.findByText('errors.generic')).toBeInTheDocument();
    expect(screen.queryByText('Network error')).toBeNull();
  });

  it('offers to remove an existing avatar', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(<AvatarPickerModal isOpen avatarUrl="preset:wolf" userId="u1" onClose={vi.fn()} onSave={onSave} />);

    fireEvent.click(screen.getByText('profile.avatarPicker.remove'));

    expect(onSave).toHaveBeenCalledWith(null);
  });
});

describe('AvatarPickerModal failures', () => {
  it('translates a failure key from the store instead of showing it raw', async () => {
    const onSave = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));
    render(<AvatarPickerModal isOpen avatarUrl={null} userId="u1" onClose={vi.fn()} onSave={onSave} />);

    fireEvent.click(screen.getByLabelText('profile.avatarPicker.names.wolf'));

    // t is mocked to echo the key, so the text is the key of the translated message.
    await vi.waitFor(() => expect(screen.getByText('errors.offline')).toBeInTheDocument());
  });
});
