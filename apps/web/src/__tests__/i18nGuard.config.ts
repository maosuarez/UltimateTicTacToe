import { fileURLToPath } from 'node:url';
import type { GuardConfig } from '../../../../scripts/i18n-guard/guard';

const here = (p: string): string => fileURLToPath(new URL(p, import.meta.url));

export const webGuardConfig: GuardConfig = {
  srcDir: here('..'),
  localeFiles: { en: here('../locales/en.json'), es: here('../locales/es.json') },
  baseLang: 'en',
  pluralForms: { en: ['one', 'other'], es: ['one', 'many', 'other'] },
  allowedTexts: [
    { text: 'Ultimate Tic Tac Toe', reason: 'product name, never translated' },
    { text: 'X', reason: 'player mark' },
    { text: 'O', reason: 'player mark' },
    { text: 'ELO', reason: 'rating system name, kept in both languages' },
    { text: 'Ultimate', reason: 'first line of the logo lockup, part of the product name' },
    { text: 'Tic Tac Toe', reason: 'second line of the logo lockup, part of the product name' },
    { text: 'U', reason: 'logo mark letter' },
    { text: 'Google', reason: 'provider brand name' },
    { text: 'GitHub', reason: 'provider brand name' },
    { text: 'Ctrl', reason: 'keyboard key name shown in the shortcuts hint' },
    { text: 'Enter', reason: 'keyboard key name shown in the shortcuts hint' },
    { text: 'Esc', reason: 'keyboard key name shown in the shortcuts hint' },
    { text: 'Play Ultimate Tic Tac Toe in your browser — local hot-seat and online multiplayer.', reason: 'static <meta description> rendered by the server, which does not know the language' },
  ],
  allowedFiles: [
    { path: 'app/api/', reason: 'server routes: JSON for machines, not interface text' },
    { path: 'services/supabase.service.ts', reason: 'error messages are English diagnostics for the console; screens show the key utils/errorMessage picks' },
  ],
  unusedAllowed: [
    { prefix: 'builder.', reason: 'AI Builder copy mirrored from desktop; the builder only exists there' },
    { prefix: 'settings.admin.', reason: 'admin console copy; the console is not wired into the web settings yet' },
    { prefix: 'updateBanner.', reason: 'in-app updater copy mirrored from desktop; web has no updater' },
  ],
};
