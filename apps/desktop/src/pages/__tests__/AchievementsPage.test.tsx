// @vitest-environment jsdom
import '@/services/i18n';
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import en from '../../locales/en.json';
import type { AchievementWithStatus } from '@/types/achievement.types';

/** Resolves a dotted key against the real English dictionary, with basic {{var}} interpolation. */
function resolveEnglish(key: string, options?: Record<string, unknown>): string {
  const value = key.split('.').reduce<unknown>((node, segment) => {
    if (node !== null && typeof node === 'object' && segment in node) {
      return (node as Record<string, unknown>)[segment];
    }
    return undefined;
  }, en);

  if (typeof value !== 'string') {
    return options && 'defaultValue' in options ? String(options.defaultValue) : key;
  }

  return value.replace(/\{\{(\w+)\}\}/g, (_match, token: string) =>
    options && token in options ? String(options[token]) : `{{${token}}}`
  );
}

vi.mock('react-i18next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-i18next')>()),
  useTranslation: () => ({ t: (key: string, options?: Record<string, unknown>) => resolveEnglish(key, options) }),
}));

const achievements: AchievementWithStatus[] = [
  {
    id: 'first_blood',
    emoji: '🎯',
    name: 'Primera sangre',
    description: 'Gana tu primera partida',
    category: 'progression',
    isHidden: false,
    unlocked: true,
    unlockedAt: new Date().toISOString(),
  },
  {
    id: 'speedster',
    emoji: '⚡',
    name: 'Velocista',
    description: 'Gana en menos de 30 movimientos',
    category: 'skill',
    isHidden: false,
    unlocked: false,
    unlockedAt: null,
  },
];

vi.mock('@/hooks/useAchievements', () => ({
  useAchievements: () => ({
    achievements,
    unlocked: 1,
    total: 2,
    progress: 50,
    loading: false,
    error: null,
  }),
}));

import { ViewAchievements } from '../AchievementsPage';

afterEach(cleanup);

describe('ViewAchievements (English locale)', () => {
  it('renders English titles and descriptions for achievement cards, not the raw Spanish DB values', () => {
    render(<ViewAchievements navigate={vi.fn()} blueColor="#00f" redColor="#f00" />);

    expect(screen.getByText('First Blood')).toBeInTheDocument();
    expect(screen.getByText('Win your first match')).toBeInTheDocument();
    expect(screen.getByText('Speedster')).toBeInTheDocument();
    expect(screen.getByText('Win in fewer than 30 moves')).toBeInTheDocument();

    expect(screen.queryByText('Primera sangre')).toBeNull();
    expect(screen.queryByText('Gana tu primera partida')).toBeNull();
  });

  it('localizes the page chrome', () => {
    render(<ViewAchievements navigate={vi.fn()} blueColor="#00f" redColor="#f00" />);

    expect(screen.getByText('Achievements')).toBeInTheDocument();
    expect(screen.getByText('Total Progress')).toBeInTheDocument();
    expect(screen.getByText('1 / 2 unlocked')).toBeInTheDocument();
    expect(screen.getByText('Unlocked')).toBeInTheDocument();
    expect(screen.getByText('Locked')).toBeInTheDocument();
  });
});
