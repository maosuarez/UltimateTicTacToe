import { describe, expect, it } from 'vitest';
import en from '../en.json';
import es from '../es.json';

describe('web locale parity', () => {
  // Plural-aware key and variable comparison lives in the i18n guard (src/__tests__/i18nGuard.test.ts).
  const ACHIEVEMENT_IDS = [
    'first_blood', 'speedster', 'good_loser', 'on_fire', 'centurion',
    'early_bird', 'showtime', 'defender', 'undefeated', 'grandmaster',
    'traveler', 'diamond', 'terminator', 'precision',
  ];

  it.each([['en', en], ['es', es]] as const)('%s localizes name and description for every achievement catalog item', (_, locale) => {
    for (const id of ACHIEVEMENT_IDS) {
      expect(locale.achievements.items, id).toHaveProperty(`${id}.name`);
      expect(locale.achievements.items, id).toHaveProperty(`${id}.description`);
    }
  });
});
