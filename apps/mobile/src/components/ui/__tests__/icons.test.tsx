// Icons are drawn, not typed: no control keeps a text symbol, and an icon is hidden from
// screen readers unless it carries its own name.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { render, screen } from '@testing-library/react-native';
import { Icon } from '../Icon';

const SRC = join(__dirname, '../../..');
const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => {
    const f = join(dir, n);
    if (statSync(f).isDirectory()) return n === '__tests__' ? [] : files(f);
    return f.endsWith('.tsx') ? [f] : [];
  });

describe('Icon', () => {
  it('is hidden from screen readers by default', async () => {
    await render(<Icon name="settings" />);
    const props = screen.getByTestId('icon-settings', { includeHiddenElements: true }).props;
    expect(props.accessibilityElementsHidden).toBe(true);
    expect(props.importantForAccessibility).toBe('no-hide-descendants');
  });

  it('can carry its own name', async () => {
    await render(<Icon name="lock" label="Hidden achievement" />);
    expect(screen.getByLabelText('Hidden achievement')).toBeTruthy();
  });
});

describe('text symbols', () => {
  // Arrows, chevrons, marks, dingbats and geometric shapes: what the old icons were made of.
  const SYMBOLS = /[\u2190-\u21FF\u25A0-\u27BF\u2300-\u23FF\u2B00-\u2BFF\u2039\u203A\u00D7\u2713\u26BF]|&larr;|&rarr;|&times;/;
  // '∞' marks an untimed clock, '—' is punctuation: both are text, not icons.
  it.each(files(SRC).concat(join(SRC, '../App.tsx')).map((f) => [f.replace(SRC, 'src'), f]))('%s draws no icon with a text symbol', (_name, file) => {
    const code = readFileSync(file, 'utf8').split('\n').filter((l) => !l.trim().startsWith('//')).join('\n');
    expect(code).not.toMatch(SYMBOLS);
  });
});
