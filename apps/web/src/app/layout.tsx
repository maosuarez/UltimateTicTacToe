import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { AuthGuard } from '@/components/layout/AuthGuard';
import { SettingsSync } from '@/components/layout/SettingsSync';
import './globals.css';

export const metadata: Metadata = {
  title: 'Ultimate Tic Tac Toe',
  description: 'Play Ultimate Tic Tac Toe in your browser — local hot-seat and online multiplayer.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <SettingsSync />
        <AuthGuard>{children}</AuthGuard>
      </body>
    </html>
  );
}
