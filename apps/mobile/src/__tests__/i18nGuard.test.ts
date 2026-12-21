import {
  checkKeyUsage,
  checkLocales,
  collectKeyUsage,
  findUnusedKeys,
  flatten,
  loadLocales,
  scanHardcodedText,
  scanSource,
} from '../../../../scripts/i18n-guard/guard';
import { mobileGuardConfig } from '../../i18nGuard.config';

const fmt = (v: Array<{ file: string; line: number; kind: string; text: string }>): string[] =>
  v.map((x) => `${x.file}:${x.line} [${x.kind}] ${x.text}`);

describe('mobile i18n guard', () => {
  it('has no hardcoded interface text (see i18nGuard.config.ts for the exceptions)', () => {
    expect(fmt(scanSource(mobileGuardConfig))).toEqual([]);
  });

  it('has the same keys, variables and plural forms in every language', () => {
    expect(checkLocales(loadLocales(mobileGuardConfig), mobileGuardConfig)).toEqual([]);
  });

  it('only uses keys that exist', () => {
    expect(checkKeyUsage(collectKeyUsage(mobileGuardConfig), loadLocales(mobileGuardConfig))).toEqual([]);
  });

  it('leaves no unused keys behind', () => {
    const locales = loadLocales(mobileGuardConfig);
    expect(findUnusedKeys(collectKeyUsage(mobileGuardConfig), locales.en, mobileGuardConfig)).toEqual([]);
  });
});

// The guard has to fail where it should: these samples are what a careless change looks like.
describe('guard on samples', () => {
  const scan = (source: string): string[] =>
    fmt(scanHardcodedText('Sample.tsx', source, mobileGuardConfig));

  it('flags text in <Text> and in expressions', () => {
    expect(scan('export const A = () => <Text>Hello there</Text>;')).toEqual(['Sample.tsx:1 [jsx-text] Hello there']);
    expect(scan("export const A = ({ x }: { x: boolean }) => <Text>{x ? 'Yes' : 'No'}</Text>;").length).toBeGreaterThanOrEqual(2);
    expect(scan('export const A = ({ n }: { n: number }) => <Text>{`${n} items`}</Text>;')).toHaveLength(1);
  });

  it('flags accessibility labels and hints, placeholders and the app\'s own text props', () => {
    const attrs = ['accessibilityLabel="Close"', 'accessibilityHint="Closes it"', 'placeholder="Search"', 'confirmLabel="Remove"', 'title="Tip"'];
    const src = '<>' + attrs.map((a) => `<Item ${a} />`).join('') + '</>';
    expect(scan(`export const A = () => ${src};`).map((v) => v.split(' ')[1])).toEqual([
      '[attr:accessibilityLabel]', '[attr:accessibilityHint]', '[attr:placeholder]', '[attr:confirmLabel]', '[attr:title]',
    ]);
  });

  it('flags visible strings handed to labels and calls, and fixed-locale formatting', () => {
    expect(scan("export const tabs = [{ label: 'Moves' }];")).toHaveLength(1);
    expect(scan("announce('Game over');")).toHaveLength(1);
    expect(scan("new Date().toLocaleDateString();")).toHaveLength(1);
    expect(scan("new Intl.DateTimeFormat('en');")).toHaveLength(1);
  });

  it('accepts translated text, symbols, the allowed names and code-only strings', () => {
    expect(scan("export const A = () => <Text accessibilityLabel={t('a.b')}>{t('c.d')} · <Text>X</Text> {n} {'→'}</Text>;")).toEqual([]);
    expect(scan("const x = { type: 'chat', name: 'tricki-mobile' };")).toEqual([]);
  });
});

describe('guard on locale samples', () => {
  const flat = (o: unknown) => flatten(o);

  it('reports missing keys, changed variables and missing plural forms', () => {
    const problems = checkLocales({
      en: flat({ a: 'Hi {{name}}', n_one: '{{count}} item', n_other: '{{count}} items', only: 'x' }),
      es: flat({ a: 'Hola', n_one: '{{count}} cosa', n_other: '{{count}} cosas' }),
    }, mobileGuardConfig);
    expect(problems).toEqual(expect.arrayContaining([
      'es: missing key only',
      'es: a uses {} but en uses {name}',
      'es: n lacks plural form _many',
    ]));
  });

  it('reports keys that do not exist and keys nobody uses', () => {
    const locales = { en: flat({ real: 'x', dead: 'y' }), es: flat({ real: 'x', dead: 'y' }) };
    const usage = { calls: [{ file: 'A.tsx', line: 3, key: 'ghost' }, { file: 'A.tsx', line: 4, key: 'real' }], prefixes: [], literals: new Set(['real']) };
    expect(checkKeyUsage(usage, locales)).toEqual(['en: A.tsx:3 uses missing key "ghost"', 'es: A.tsx:3 uses missing key "ghost"']);
    expect(findUnusedKeys(usage, locales.en, mobileGuardConfig)).toEqual(['dead']);
  });
});
