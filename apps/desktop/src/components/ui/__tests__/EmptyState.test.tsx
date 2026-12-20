// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { EmptyState } from '../EmptyState';
import { NoResults } from '../NoResults';

vi.mock('react-i18next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-i18next')>()),
  useTranslation: () => ({ t: (k: string) => k }),
}));

afterEach(cleanup);

describe('EmptyState', () => {
  it('renders title, body and actions that fire', () => {
    const onClick = vi.fn();
    render(<EmptyState kind="replays" title="Title" body="Body" actions={[{ label: 'Go', onClick, primary: true }]} />);
    expect(screen.getByRole('heading', { level: 2, name: 'Title' })).toBeInTheDocument();
    expect(screen.getByText('Body')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Go' }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it.each(['replays', 'friends', 'rooms'] as const)('hides the %s illustration from screen readers', (kind) => {
    const { container } = render(<EmptyState kind={kind} title="T" />);
    const art = container.querySelector('svg.es-art');
    expect(art).toHaveAttribute('aria-hidden', 'true');
    expect(art).toHaveAttribute('focusable', 'false');
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it('uses the requested heading level, or none', () => {
    const { rerender } = render(<EmptyState kind="friends" title="T" headingLevel={3} />);
    expect(screen.getByRole('heading', { level: 3 })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 1 })).not.toBeInTheDocument();
    rerender(<EmptyState kind="friends" title="T" headingLevel={0} />);
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
  });

  it('has a compact form and announces notes politely', () => {
    const { container } = render(<EmptyState kind="rooms" title="T" compact note="Copied" />);
    expect(container.querySelector('.empty-state')).toHaveClass('compact');
    expect(screen.getByRole('status')).toHaveTextContent('Copied');
  });

  it('draws only with tokens (no hardcoded colours) and stops moving under reduced motion', () => {
    const css = readFileSync(resolve(process.cwd(), 'src/styles/globals.css'), 'utf8');
    const block = css.slice(css.indexOf('/* Empty states'));
    expect(block).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(/);
    expect(block).toContain('[data-reduce-motion="true"] .empty-state .es-art * { animation: none !important; }');
    expect(block).toMatch(/@media \(prefers-reduced-motion: reduce\) \{ \.empty-state \.es-art \* \{ animation: none !important; \} \}/);
    expect(block.match(/@keyframes es-mv0/g)).toHaveLength(1);
  });
});

describe('NoResults', () => {
  it('offers to clear the filters', () => {
    const onClear = vi.fn();
    render(<NoResults onClear={onClear} />);
    fireEvent.click(screen.getByRole('button', { name: 'empty.filtered.clear' }));
    expect(onClear).toHaveBeenCalled();
  });
});
