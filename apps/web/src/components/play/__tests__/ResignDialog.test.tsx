import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '@/services/i18n';
import { cleanup, render, screen } from '@testing-library/react';
import { ResignDialog } from '../ResignDialog';

afterEach(cleanup);

describe('ResignDialog', () => {
  it('online: only the player who resigns loses', () => {
    render(<ResignDialog online onCancel={vi.fn()} onConfirm={vi.fn()} />);
    expect(screen.getByText(/You lose the match and your opponent wins/)).toBeInTheDocument();
    expect(screen.queryByText(/both players/i)).not.toBeInTheDocument();
  });

  it('local: the other player wins', () => {
    render(<ResignDialog online={false} onCancel={vi.fn()} onConfirm={vi.fn()} />);
    expect(screen.getByText(/the other player wins/)).toBeInTheDocument();
  });
});
