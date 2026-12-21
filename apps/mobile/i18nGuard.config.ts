import { join } from 'node:path';
import type { GuardConfig } from '../../scripts/i18n-guard/guard';

export const mobileGuardConfig: GuardConfig = {
  srcDir: join(__dirname, 'src'),
  localeFiles: { en: join(__dirname, 'src/locales/en.json'), es: join(__dirname, 'src/locales/es.json') },
  baseLang: 'en',
  pluralForms: { en: ['one', 'other'], es: ['one', 'many', 'other'] },
  // Props of this app's own components and React Native accessibility props that carry visible or spoken text.
  extraTextAttrs: ['accessibilityLabel', 'accessibilityHint', 'accessibilityValue', 'confirmLabel', 'cancelLabel', 'primaryLabel', 'body', 'note', 'subtitle', 'message'],
  extraTextKeys: ['confirmLabel', 'cancelLabel', 'primaryLabel', 'accessibilityLabel', 'accessibilityHint'],
  allowedTexts: [
    { text: 'Ultimate Tic Tac Toe', reason: 'product name, never translated' },
    { text: 'X', reason: 'player mark' },
    { text: 'O', reason: 'player mark' },
    { text: 'Ultimate', reason: 'first line of the logo lockup, part of the product name' },
    { text: 'Tic Tac Toe', reason: 'second line of the logo lockup, part of the product name' },
    { text: 'U', reason: 'logo mark letter' },
    { text: 'Player', reason: 'name sent to the other device when nobody typed one; it must not depend on this phone\'s language' },
    { text: 'Opponent', reason: 'name stored in the match when the opponent is unknown; stored names do not depend on the language' },
    { text: 'Username is already taken', reason: 'English diagnostic of the error object; screens show the key its code maps to' },
  ],
  allowedFiles: [
    { path: 'services/supabase.service.ts', reason: 'error messages are English diagnostics for the console; screens show the key utils/errorMessage picks' },
  ],
  unusedAllowed: [],
};
