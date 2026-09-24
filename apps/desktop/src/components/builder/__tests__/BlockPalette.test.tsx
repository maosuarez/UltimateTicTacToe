// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { IR_NODE_SPECS } from '@ultimate-tricki/types';
import type { IrPortType } from '@ultimate-tricki/types';
import { BLOCK_INFO, PALETTE_GROUPS, PORT_INFO } from '@/config/aiBlocks';
import { BlockPalette } from '../BlockPalette';

afterEach(() => {
  cleanup();
  localStorage.clear();
});

function renderPalette(): void {
  render(
    <BlockPalette blockCount={0} isFull={false} drag={null} onAdd={vi.fn()} onPointerDown={vi.fn()} wasDrag={() => false} />,
  );
}

/** Category label → count badge text, for every visible category. */
function categoryCounts(): Record<string, string> {
  const counts: Record<string, string> = {};
  for (const head of document.querySelectorAll('.palette-category-head')) {
    const label = head.querySelector('.t-tag')?.textContent ?? '';
    counts[label] = head.querySelector('.palette-count')?.textContent ?? '';
  }
  return counts;
}

const blockLabels = (): string[] => [...document.querySelectorAll('.palette-category-body .palette-item')].map((el) => el.textContent ?? '');

describe('BlockPalette type filters', () => {
  it('offers a chip for All and every IR output port type', () => {
    renderPalette();
    const chips = within(screen.getByRole('radiogroup')).getAllByRole('radio');
    expect(chips.map((c) => c.textContent)).toEqual([
      'All',
      ...(['selector', 'scorer', 'condition', 'evaluator', 'move_check'] as const).map((type) => PORT_INFO[type].plural),
    ]);
  });

  it.each<IrPortType>(['selector', 'scorer', 'condition', 'evaluator', 'move_check'])(
    'shows only %s blocks when that chip is selected',
    (type) => {
      renderPalette();
      fireEvent.click(screen.getByRole('radio', { name: PORT_INFO[type].plural }));
      const expected = PALETTE_GROUPS.flatMap((g) => g.blocks).filter(
        (kind) => kind !== 'model_output' && IR_NODE_SPECS[kind].output === type,
      );
      expect(expected.length).toBeGreaterThan(0);
      const labels = blockLabels();
      expect(labels).toHaveLength(expected.length);
      for (const kind of expected) {
        if (kind !== 'model_output') expect(labels.some((l) => l.includes(BLOCK_INFO[kind].label))).toBe(true);
      }
    },
  );

  it('filters evaluator and move-check blocks from the collapsed rail shortcuts', () => {
    localStorage.setItem('ai-builder.palette-layout', JSON.stringify({ width: 340, collapsed: true }));
    renderPalette();
    fireEvent.click(screen.getByRole('button', { name: PORT_INFO.evaluator.plural }));
    expect(screen.getByRole('radio', { name: PORT_INFO.evaluator.plural })).toHaveAttribute('aria-checked', 'true');
    expect(blockLabels().some((l) => l.includes(BLOCK_INFO.eval_sum.label))).toBe(true);
    expect(blockLabels().some((l) => l.includes(BLOCK_INFO.move_not.label))).toBe(false);
  });
});

describe('BlockPalette category counts', () => {
  it('Actions holds the 4 move action blocks', () => {
    const actions = PALETTE_GROUPS.find((g) => g.key === 'actions');
    expect(actions?.blocks).toEqual(['play_center', 'play_corner', 'play_cell', 'random_move']);
  });

  it('badges reflect the active filter and restore when cleared', () => {
    renderPalette();
    expect(categoryCounts()['Actions']).toBe('4');

    const search = screen.getByRole('searchbox');
    fireEvent.change(search, { target: { value: 'corner' } });
    expect(categoryCounts()['Actions']).toBe('1');

    fireEvent.change(search, { target: { value: '' } });
    fireEvent.click(screen.getByRole('radio', { name: PORT_INFO.scorer.plural }));
    expect(categoryCounts()['Actions']).toBeUndefined();

    fireEvent.click(screen.getByRole('radio', { name: 'All' }));
    const counts = categoryCounts();
    expect(counts['Actions']).toBe('4');
    for (const group of PALETTE_GROUPS) expect(counts[group.label]).toBe(String(group.blocks.length));
  });
});
