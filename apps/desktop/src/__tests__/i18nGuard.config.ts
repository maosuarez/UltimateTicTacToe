import { fileURLToPath } from 'node:url';
import type { GuardConfig } from '../../../../scripts/i18n-guard/guard';

const here = (p: string): string => fileURLToPath(new URL(p, import.meta.url));

export const desktopGuardConfig: GuardConfig = {
  srcDir: here('..'),
  localeFiles: { en: here('../locales/en.json'), es: here('../locales/es.json') },
  baseLang: 'en',
  pluralForms: { en: ['one', 'other'], es: ['one', 'many', 'other'] },
  // This app's own components take their text through these props and keys.
  extraTextAttrs: ['desc', 'sub', 'badge', 'hint', 'detail', 'tooltip', 'emptyLabel', 'emptyMessage', 'disabledReason', 'authorName', 'preview'],
  extraTextKeys: ['desc', 'sub', 'detail', 'hint', 'badge'],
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
    { text: '|&lt;', reason: 'arrow glyph on a step button; the button has a translated accessible name' },
    { text: '&lt;', reason: 'arrow glyph on a step button; the button has a translated accessible name' },
    { text: '&gt;', reason: 'arrow glyph on a step button; the button has a translated accessible name' },
    { text: '&gt;|', reason: 'arrow glyph on a step button; the button has a translated accessible name' },
  ],
  allowedFiles: [
    { path: 'services/supabase.service.ts', reason: 'error messages are English diagnostics for the console; screens show the key utils/errorMessage picks' },
    { path: 'services/transport/localTransport.ts', reason: 'browser fallback with sample agent metadata that no screen shows (only the Python agents page lists agents)' },
    { path: 'config/aiBlocks.ts', reason: 'English catalog that is the defaultValue of every builder.* key; both language files carry all of it (localeParity.test.ts)' },
    { path: 'utils/aiBuilderCompile.ts', reason: 'every issue keeps an English `message` for logs and tests next to the `key` that screens translate (utils/aiBuilderIssues)' },
    { path: 'utils/aiBuilderConnection.ts', reason: 'same as the compiler: English `message` plus the `key` screens translate' },
    { path: 'utils/testBrainMatch.ts', reason: 'English `message` plus the `key` the Test Brain panel translates' },
    { path: 'utils/importedModel.ts', reason: 'English `message` for tests and logs; the admin panel translates the error code and the builder issue' },
    { path: 'hooks/useSaveModel.ts', reason: 'English `message` beside the `key` the toolbar translates' },
    { path: 'hooks/useAdminImportModel.ts', reason: 'English `message` beside the `code` the admin panel translates' },
  ],
  unusedAllowed: [],
};
