// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import '@/services/i18n';
import { UsernameEditor } from '../UsernameEditor';

afterEach(cleanup);

async function save(error: Error): Promise<void> {
  render(<UsernameEditor username="old" onSave={vi.fn().mockRejectedValue(error)} />);
  fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
  fireEvent.click(screen.getByRole('button', { name: 'Save' }));
  await screen.findByText(/.+/, { selector: 'span[style*="danger"]' });
}

describe('UsernameEditor errors', () => {
  it('keeps a validated message as it is', async () => {
    await save(new Error('Username is already taken'));
    expect(screen.getByText('Username is already taken')).toBeInTheDocument();
  });

  it('translates a failure key instead of showing it', async () => {
    await save(new Error('errors.timeout'));
    expect(screen.getByText('The request took too long. Try again.')).toBeInTheDocument();
    expect(screen.queryByText('errors.timeout')).toBeNull();
  });
});
