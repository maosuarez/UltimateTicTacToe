import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import i18n, { setAppLanguage } from '@/services/i18n';
import type { RemoteMatch } from '@/types/match.types';

vi.mock('@/components/replay/ReplayThumbnail', () => ({ ReplayThumbnail: () => null }));

import { ReplayCard } from '../ReplayCard';

const match = (opponent: string): RemoteMatch => ({
  id: 'm1', mode: 'local', playerXId: 'u1', playerOId: null, playerXName: 'Ana', playerOName: opponent,
  result: 'x_wins', totalMoves: 21, durationSeconds: 95, ratingChangeX: 0, ratingChangeO: 0,
  startedAt: '2026-09-01T00:00:00Z', endedAt: '2026-09-01T00:01:35Z', createdAt: '2026-09-01T00:01:35Z',
});

afterEach(async () => { cleanup(); await setAppLanguage('en'); void i18n; });

describe('ReplayCard against a built-in AI', () => {
  it.each([
    ['en', 'Flattie (Easy)', 'vs Flattie (Easy)'],
    ['en', 'Flattie (Difícil)', 'vs Flattie (Hard)'],
    ['es', 'Flattie (Easy)', 'vs Flattie (Fácil)'],
    ['es', 'Flattie (Hard)', 'vs Flattie (Difícil)'],
    ['es', 'Alex (Hard)', 'vs Alex (Hard)'],
  ] as const)('in %s, a stored "%s" reads "%s"', async (lang, stored, shown) => {
    await setAppLanguage(lang);
    render(<ReplayCard match={match(stored)} userId="u1" onView={vi.fn()} />);
    expect(screen.getAllByText(shown).length).toBeGreaterThan(0);
  });
});
