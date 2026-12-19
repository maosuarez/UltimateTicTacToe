'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { useGameStore } from '@/stores/gameStore';
import { useUserStore } from '@/stores/userStore';
import { PUBLIC_AUTH_ROUTES, pageTitleKey } from '@/utils/routes';

/** Sets the tab title from the route, in the active language; on /play it follows the turn. */
export function PageTitle(): null {
  const { t } = useTranslation();
  const pathname = usePathname();
  const signedIn = useUserStore((s) => s.session !== null || s.isGuest);
  const authChecked = useUserStore((s) => s.authChecked);
  const turn = useGameStore((s) => (s.isActive && s.gameWinner === null ? s.game.turn : null));

  const key = pageTitleKey(pathname);
  const gated = !PUBLIC_AUTH_ROUTES.includes(pathname) && key !== null;
  let page: string | null;
  if (key === null) page = t('pageTitle.notFound');
  else if (gated && !authChecked) page = null;
  else if (gated && !signedIn) page = t('pageTitle.signIn');
  else if (key === 'play' && turn) page = t(turn === 'X' ? 'game.xTurn' : 'game.oTurn');
  else page = t(`pageTitle.${key}`);

  useEffect(() => {
    document.title = page === null ? t('pageTitle.app') : t('pageTitle.template', { page });
  }, [page, t]);
  return null;
}
