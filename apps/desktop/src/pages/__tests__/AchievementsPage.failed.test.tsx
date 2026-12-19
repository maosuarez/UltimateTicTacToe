// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import '@/services/i18n';

const retry = vi.fn();
vi.mock('@/hooks/useAchievements', () => ({
  useAchievements: () => ({ achievements: [], unlocked: 0, total: 0, progress: 0, loading: false, error: 'errors.timeout', retry }),
}));
const { ViewAchievements } = await import('../AchievementsPage');

afterEach(cleanup);

describe('ViewAchievements failure', () => {
  it('shows a readable message and a Retry that refetches', () => {
    render(<ViewAchievements navigate={vi.fn()} blueColor="#00f" redColor="#f00" />);
    expect(screen.getByText('The request took too long. Try again.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(retry).toHaveBeenCalledTimes(1);
  });
});
