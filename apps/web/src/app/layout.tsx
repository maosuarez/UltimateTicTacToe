import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { AuthGuard } from '@/components/layout/AuthGuard';
import { SettingsSync } from '@/components/layout/SettingsSync';
import { I18nProvider } from '@/components/layout/I18nProvider';
import './globals.css';

export const metadata: Metadata = {
  title: 'Ultimate Tic Tac Toe',
  description: 'Play Ultimate Tic Tac Toe in your browser — local hot-seat and online multiplayer.',
};

// Reads the persisted theme before hydration and applies data-theme to <html>
// so light-mode/system-light users never see a flash of the dark theme.
// Mirrors the 'dark' | 'light' | 'system' resolution in useSettingsDomSync.
const themeInitScript = `(function(){try{var raw=localStorage.getItem('tricki-web-settings');var theme=raw?JSON.parse(raw)?.state?.theme:'dark';var isDark=theme==='dark'||(theme!=='light'&&window.matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.setAttribute('data-theme',isDark?'dark':'light');}catch(e){}})();`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body>
        <I18nProvider>
          <SettingsSync />
          <AuthGuard>{children}</AuthGuard>
        </I18nProvider>
      </body>
    </html>
  );
}
