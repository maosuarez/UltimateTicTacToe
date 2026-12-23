// Hermes lacks parts of Intl. These tests take the members away, as on a phone, and check that
// plurals, dates and percentages still read right (Node has the full Intl, so jest alone proves nothing).
import { createInstance } from 'i18next';
import { resources } from '../../locales';
import { ensurePluralRules } from '../pluralRules';
import { formatDate, formatPercent } from '../../utils/format';

type IntlMember = 'PluralRules' | 'NumberFormat' | 'DateTimeFormat' | 'RelativeTimeFormat' | 'ListFormat' | 'Locale' | 'getCanonicalLocales';
const MEMBERS: IntlMember[] = ['PluralRules', 'NumberFormat', 'DateTimeFormat', 'RelativeTimeFormat', 'ListFormat', 'Locale', 'getCanonicalLocales'];
const saved = new Map<string, PropertyDescriptor | undefined>();

const removeIntl = (): void => {
  for (const m of MEMBERS) {
    saved.set(m, Object.getOwnPropertyDescriptor(Intl, m));
    Object.defineProperty(Intl, m, { value: undefined, configurable: true, writable: true });
  }
};
afterEach(() => {
  for (const [m, d] of saved) if (d) Object.defineProperty(Intl, m, d);
  saved.clear();
});

const translator = async (lng: 'en' | 'es') => {
  const i18n = createInstance();
  await i18n.init({ resources, lng, fallbackLng: 'en', initAsync: false, interpolation: { escapeValue: false } });
  return i18n;
};

describe('without Intl.PluralRules and the other Intl members', () => {
  it('installs a stand-in and keeps English and Spanish plurals right', async () => {
    removeIntl();
    expect(ensurePluralRules()).toBe(true);
    const en = await translator('en');
    const es = await translator('es');
    expect(en.t('history.count', { count: 1 })).toBe('1 match played');
    expect(en.t('history.count', { count: 0 })).toBe('0 matches played');
    expect(en.t('history.count', { count: 5 })).toBe('5 matches played');
    expect(es.t('history.count', { count: 1 })).toBe('1 partida jugada');
    expect(es.t('history.count', { count: 0 })).toBe('0 partidas jugadas');
    expect(es.t('history.count', { count: 7 })).toBe('7 partidas jugadas');
    expect(es.t('settings.clearBody', { count: 1 })).toMatch(/^Se borrará la partida/);
    expect(es.t('settings.clearBody', { count: 3 })).toMatch(/^Se borrarán las 3 partidas/);
  });

  it('picks Spanish "many" for whole millions, as Intl does', () => {
    removeIntl();
    ensurePluralRules();
    const rules = new Intl.PluralRules('es-CO');
    expect([rules.select(1), rules.select(2), rules.select(1_000_000), rules.select(1_500_000)]).toEqual(['one', 'other', 'many', 'other']);
    expect(rules.resolvedOptions().pluralCategories).toEqual(['one', 'many', 'other']);
    expect(new Intl.PluralRules('en').resolvedOptions().pluralCategories).toEqual(['one', 'other']);
  });

  it('does not replace a working Intl.PluralRules', () => {
    const before = Intl.PluralRules;
    expect(ensurePluralRules()).toBe(false);
    expect(Intl.PluralRules).toBe(before);
  });

  it('replaces one that throws for a language', () => {
    Object.defineProperty(Intl, 'PluralRules', { value: function Broken() { throw new RangeError('unsupported'); }, configurable: true, writable: true });
    saved.set('PluralRules', undefined);
    expect(ensurePluralRules()).toBe(true);
    expect(new Intl.PluralRules('es').select(1)).toBe('one');
  });

  it('still reads one/other through i18next\'s own rule when no stand-in is installed', async () => {
    removeIntl();
    const es = await translator('es');
    expect(es.t('history.count', { count: 1 })).toBe('1 partida jugada');
    expect(es.t('history.count', { count: 4 })).toBe('4 partidas jugadas');
  });

  it('formats dates and percentages from the dictionary, with no Intl at all', async () => {
    removeIntl();
    ensurePluralRules();
    const en = await translator('en');
    const es = await translator('es');
    const day = new Date(2026, 11, 21, 15, 4);
    expect(formatDate(day, en.t)).toBe('Dec 21, 2026');
    expect(formatDate(day, es.t)).toBe('21 dic 2026');
    expect(formatDate(day, en.t, 'long')).toBe('December 21, 2026');
    expect(formatDate(day, es.t, 'long')).toBe('21 de diciembre de 2026');
    expect(formatDate('not a date', en.t)).toBe('');
    expect(formatPercent(0.5, en.t)).toBe('50%');
    expect(formatPercent(0.5, es.t)).toBe('50 %');
  });
});
