import { describe, expect, it } from 'vitest';
import en from '../en.json';
import es from '../es.json';
import { BLOCK_INFO, INPUT_PORT_LABELS, PALETTE_GROUPS } from '@/config/aiBlocks';

describe('locale parity', () => {
  // Same keys, variables and plural forms in both languages: see the i18n guard (src/__tests__/i18nGuard.test.ts).
  it.each([['en', en], ['es', es]] as const)('%s localizes every AI Builder block, category and input port', (_, locale) => {
    const builder = locale.builder;
    for (const kind of Object.keys(BLOCK_INFO)) {
      expect(builder.blocks, kind).toHaveProperty(`${kind}.label`);
      expect(builder.blocks, kind).toHaveProperty(`${kind}.description`);
    }
    for (const group of PALETTE_GROUPS) expect(builder.categories, group.key).toHaveProperty(group.key);
    for (const port of Object.keys(INPUT_PORT_LABELS)) expect(builder.ports, port).toHaveProperty(port);
    for (const params of Object.values(BLOCK_INFO).map((b) => b.params)) {
      for (const p of params) expect(builder.params, p.key).toHaveProperty(`${p.key}.label`);
    }
  });

  it.each([['en', en], ['es', es]] as const)('%s has no entries for the removed black-box blocks', (_, locale) => {
    for (const removed of ['minimax', 'flat_monte_carlo', 'win_or_block']) {
      expect(locale.builder.blocks).not.toHaveProperty(removed);
    }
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
