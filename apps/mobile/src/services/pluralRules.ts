// Hermes may lack Intl.PluralRules (or a locale of it), which i18next needs to pick
// "one" / "many" / "other". This installs a small stand-in for English and Spanish only when
// the platform's own does not work, so plurals read right on every device.

type Category = 'one' | 'many' | 'other';

class MiniPluralRules {
  private readonly lang: string;
  private readonly ordinal: boolean;

  constructor(locale?: string | string[], options?: { type?: string }) {
    const tag = Array.isArray(locale) ? locale[0] : locale;
    this.lang = String(tag ?? 'en').toLowerCase().split(/[-_]/)[0];
    this.ordinal = options?.type === 'ordinal';
  }

  select(n: number): Category {
    if (this.ordinal) return 'other';
    if (n === 1) return 'one';
    // CLDR: Spanish uses "many" for exact millions ("1 millón de partidas").
    if (this.lang === 'es' && n !== 0 && Number.isInteger(n) && n % 1_000_000 === 0) return 'many';
    return 'other';
  }

  resolvedOptions(): { locale: string; pluralCategories: Category[] } {
    return { locale: this.lang, pluralCategories: this.lang === 'es' && !this.ordinal ? ['one', 'many', 'other'] : ['one', 'other'] };
  }

  static supportedLocalesOf(locales: string | string[]): string[] {
    return Array.isArray(locales) ? locales : [locales];
  }
}

function works(): boolean {
  try {
    const PR = (Intl as { PluralRules?: typeof Intl.PluralRules }).PluralRules;
    if (typeof PR !== 'function') return false;
    return new PR('es').select(1) === 'one' && new PR('en').select(2) === 'other';
  } catch {
    return false;
  }
}

/** Returns true when the stand-in was installed. */
export function ensurePluralRules(): boolean {
  if (works()) return false;
  try {
    if (typeof Intl === 'undefined') {
      (globalThis as { Intl?: unknown }).Intl = { PluralRules: MiniPluralRules };
    } else {
      Object.defineProperty(Intl, 'PluralRules', { value: MiniPluralRules, configurable: true, writable: true });
    }
    return true;
  } catch {
    // Frozen Intl: i18next then falls back to its own one/other rule.
    return false;
  }
}
