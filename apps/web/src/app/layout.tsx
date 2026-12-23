import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { Inter, JetBrains_Mono } from 'next/font/google';
import { AuthGuard } from '@/components/layout/AuthGuard';
import { SettingsSync } from '@/components/layout/SettingsSync';
import { PageTitle } from '@/components/layout/PageTitle';
import { I18nProvider } from '@/components/layout/I18nProvider';
import './globals.css';
import './phone.css';

const inter = Inter({ subsets: ['latin'], weight: ['400', '500', '600', '700', '800'], variable: '--font-inter', display: 'swap' });
const jetbrains = JetBrains_Mono({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--font-jetbrains', display: 'swap' });

// No static title: PageTitle sets it per route and language, and a metadata title
// would be re-applied over it when the page hydrates.
export const metadata: Metadata = {
  description: 'Play Ultimate Tic Tac Toe in your browser — local hot-seat and online multiplayer.',
};

// Edge to edge on phones; phone.css keeps the controls clear of the notch and the home bar.
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover' };

// Reads the persisted theme before hydration and applies data-theme to <html>
// so light-mode/system-light users never see a flash of the dark theme.
// Mirrors the 'dark' | 'light' | 'system' resolution in useSettingsDomSync.
const themeInitScript = `(function(){try{var raw=localStorage.getItem('tricki-web-settings');var theme=raw?JSON.parse(raw)?.state?.theme:'dark';var isDark=theme==='dark'||(theme!=='light'&&window.matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.setAttribute('data-theme',isDark?'dark':'light');}catch(e){}})();`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrains.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body>
        <I18nProvider>
          <SettingsSync />
          <PageTitle />
          <AuthGuard>{children}</AuthGuard>
        </I18nProvider>
      </body>
    </html>
  );
}
