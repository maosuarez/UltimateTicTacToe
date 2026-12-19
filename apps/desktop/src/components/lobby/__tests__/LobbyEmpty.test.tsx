// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import '@/services/i18n';
import { LobbyEmpty } from '../LobbyEmpty';

afterEach(cleanup);

describe('LobbyEmpty', () => {
  it('does not announce a match that is not about to begin', () => {
    const navigate = vi.fn();
    render(<LobbyEmpty navigate={navigate} />);

    expect(screen.queryByText(/about to begin/i)).toBeNull();
    expect(screen.getByText('You are not in a room')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Create Game' }));
    expect(navigate).toHaveBeenCalledWith('create');
  });
});
