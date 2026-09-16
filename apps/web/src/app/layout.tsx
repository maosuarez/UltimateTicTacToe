import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { AuthGuard } from '@/components/layout/AuthGuard';
import './globals.css';

export const metadata: Metadata = {
  title: 'Ultimate Tic Tac Toe',
  description: 'Play Ultimate Tic Tac Toe in your browser — local hot-seat and online multiplayer.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <AuthGuard>{children}</AuthGuard>
      </body>
    </html>
  );
}
