import '@testing-library/jest-dom/vitest';
import { afterEach, expect, it, vi } from 'vitest';
import '@/services/i18n';
import { cleanup, render, screen } from '@testing-library/react';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));

import { LobbyIdle } from '../LobbyIdle';

afterEach(cleanup);

it('does not announce a match when there is no room', () => {
  render(<LobbyIdle />);
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('You are not in a room');
  expect(screen.queryByText(/about to begin/i)).not.toBeInTheDocument();
});
