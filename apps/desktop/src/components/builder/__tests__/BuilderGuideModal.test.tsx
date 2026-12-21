// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { BLOCK_INFO, OUTPUT_NODE_INFO } from '@/config/aiBlocks';
import { BuilderGuideModal } from '../BuilderGuideModal';

afterEach(cleanup);

const builderCss = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), '../../../styles/builder.css'), 'utf8');

/** Declarations of the first rule whose selector is exactly `selector`. */
function ruleOf(selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = new RegExp(`(?:^|\\n)${escaped}\\s*\\{([^}]*)\\}`).exec(builderCss);
  return match?.[1] ?? '';
}

function renderGuide(): void {
  render(<BuilderGuideModal open onClose={vi.fn()} hasBlocks={false} onLoadDemo={vi.fn()} />);
}

describe('BuilderGuideModal diagrams', () => {
  it('renders every block label and arrow of both diagrams', () => {
    renderGuide();
    const [heuristic, search] = document.querySelectorAll('.guide-diagram');
    expect(heuristic).toBeDefined();
    expect(search).toBeDefined();

    const labels = (el: Element | undefined): string[] =>
      [...(el?.querySelectorAll('.guide-block-label') ?? [])].map((n) => n.textContent ?? '');
    expect(labels(heuristic)).toEqual([
      BLOCK_INFO.move_wins_game.label,
      BLOCK_INFO.move_not.label,
      BLOCK_INFO.prefer_center.label,
      BLOCK_INFO.prefer_corner.label,
      BLOCK_INFO.random_noise.label,
      BLOCK_INFO.priority_list.label,
      OUTPUT_NODE_INFO.label,
    ]);
    expect(labels(search)).toEqual([
      BLOCK_INFO.eval_game_over.label,
      BLOCK_INFO.eval_boards_won.label,
      BLOCK_INFO.eval_two_in_row.label,
      BLOCK_INFO.eval_centers.label,
      BLOCK_INFO.eval_sum.label,
      BLOCK_INFO.my_best_reply.label,
      BLOCK_INFO.their_best_reply.label,
      BLOCK_INFO.after_my_move.label,
      BLOCK_INFO.best_scored.label,
    ]);
    expect(heuristic?.querySelectorAll('.guide-arrow')).toHaveLength(2);
    expect(search?.querySelectorAll('.guide-arrow')).toHaveLength(5);
    expect(screen.getByRole('dialog')).toHaveClass('builder-guide');
  });
});

describe('builder guide styles', () => {
  it('widens the modal to 1080px, but never past the screen beside the sidebar', () => {
    expect(ruleOf('.builder-guide')).toContain('width: min(1080px, 100%)');
    expect(ruleOf('.builder-guide-backdrop')).not.toContain('position: fixed');
  });

  it('never compresses diagram stages: fixed arrows, unshrinkable blocks, horizontal scroll', () => {
    expect(ruleOf('.guide-diagram')).toContain('overflow-x: auto');
    expect(ruleOf('.guide-diagram > *')).toContain('flex: none');
    expect(ruleOf('.guide-arrow')).toContain('width: 48px');
    expect(ruleOf('.guide-arrow')).not.toContain('flex: 1');
    expect(ruleOf('.guide-block')).toContain('white-space: nowrap');
    expect(ruleOf('.guide-block')).toContain('min-width: max-content');
    expect(ruleOf('.guide-col')).toContain('min-width: max-content');
  });
});
