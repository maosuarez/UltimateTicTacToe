import { describe, expect, it } from 'vitest';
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
import { webGuardConfig } from './i18nGuard.config';

const fmt = (v: Array<{ file: string; line: number; kind: string; text: string }>): string[] =>
  v.map((x) => `${x.file}:${x.line} [${x.kind}] ${x.text}`);

describe('web i18n guard', () => {
  it('has no hardcoded interface text (see i18nGuard.config.ts for the exceptions)', () => {
    expect(fmt(scanSource(webGuardConfig))).toEqual([]);
  });

  it('has the same keys, variables and plural forms in every language', () => {
    expect(checkLocales(loadLocales(webGuardConfig), webGuardConfig)).toEqual([]);
  });

  it('only uses keys that exist', () => {
    expect(checkKeyUsage(collectKeyUsage(webGuardConfig), loadLocales(webGuardConfig))).toEqual([]);
  });

  it('leaves no unused keys behind', () => {
    const locales = loadLocales(webGuardConfig);
    expect(findUnusedKeys(collectKeyUsage(webGuardConfig), locales.en, webGuardConfig)).toEqual([]);
  });
});

// The guard has to fail where it should: these samples are what a careless change looks like.
describe('guard on samples', () => {
  const scan = (source: string): string[] => fmt(scanHardcodedText('Sample.tsx', source, { allowedTexts: webGuardConfig.allowedTexts }));

  it('flags JSX text and text in expressions', () => {
    expect(scan('export const A = () => <p>Hello there</p>;')).toEqual(['Sample.tsx:1 [jsx-text] Hello there']);
    expect(scan("export const A = ({ x }: { x: boolean }) => <p>{x ? 'Yes' : 'No'}</p>;").length).toBeGreaterThanOrEqual(2);
    expect(scan('export const A = ({ n }: { n: number }) => <p>{`${n} items`}</p>;')).toHaveLength(1);
  });

  it('flags accessible names, titles, placeholders and alt text', () => {
    const src = '<>' + ['aria-label="Close"', 'title="Tip"', 'placeholder="Search"', 'alt="Logo"'].map((a) => `<i ${a} />`).join('') + '</>';
    expect(scan(`export const A = () => ${src};`).map((v) => v.split(' ')[1])).toEqual(['[attr:aria-label]', '[attr:title]', '[attr:placeholder]', '[attr:alt]']);
  });

  it('flags visible strings handed to labels and calls, and fixed-locale formatting', () => {
    expect(scan("export const tabs = [{ label: 'Moves' }];")).toHaveLength(1);
    expect(scan("setError('Could not save');")).toHaveLength(1);
    expect(scan("document.title = 'Home';")).toHaveLength(1);
    expect(scan("new Date().toLocaleDateString('en-US');")).toHaveLength(1);
    expect(scan("new Intl.DateTimeFormat('en');")).toHaveLength(1);
  });

  it('accepts translated text, symbols, the allowed names and code-only strings', () => {
    expect(scan("export const A = () => <p aria-label={t('a.b')}>{t('c.d')} · <b>X</b> ELO {n} {'→'}</p>;")).toEqual([]);
    expect(scan("const x = { type: 'chat', name: 'tricki-web-settings' };")).toEqual([]);
  });
});

describe('guard on locale samples', () => {
  const cfg = { ...webGuardConfig, pluralForms: { en: ['one', 'other'], es: ['one', 'many', 'other'] } };
  const flat = (o: unknown) => flatten(o);

  it('reports missing keys, changed variables and missing plural forms', () => {
    const problems = checkLocales({
      en: flat({ a: 'Hi {{name}}', n_one: '{{count}} item', n_other: '{{count}} items', only: 'x' }),
      es: flat({ a: 'Hola', n_one: '{{count}} cosa', n_other: '{{count}} cosas' }),
    }, cfg);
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
    expect(findUnusedKeys(usage, locales.en, cfg)).toEqual(['dead']);
  });
});
