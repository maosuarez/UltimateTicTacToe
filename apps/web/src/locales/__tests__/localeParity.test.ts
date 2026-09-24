import { describe, expect, it } from 'vitest';
import en from '../en.json';
import es from '../es.json';

/** Every dotted key path of a nested locale object. */
function keyPaths(value: unknown, prefix = ''): string[] {
  if (typeof value !== 'object' || value === null) return [prefix];
  return Object.entries(value).flatMap(([k, v]) => keyPaths(v, prefix === '' ? k : `${prefix}.${k}`));
}

describe('web locale parity', () => {
  it('en and es define exactly the same keys', () => {
    expect(keyPaths(es).sort()).toEqual(keyPaths(en).sort());
  });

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
