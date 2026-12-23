import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { Icon } from '@/components/ui';
import type { Navigation } from '@/hooks/useNavigation';

const PLAY_ROUTES = ['/', '/play', '/create', '/join', '/lobby'];

interface PhoneTabBarProps {
  nav: Navigation;
  menuOpen: boolean;
  onOpenMenu: () => void;
}

/** Phone navigation, the same three actions as the mobile app. Play returns to the match or room in progress. */
export function PhoneTabBar({ nav, menuOpen, onOpenMenu }: PhoneTabBarProps): React.ReactElement {
  const { t } = useTranslation();
  const pathname = usePathname();
  const inPlay = PLAY_ROUTES.includes(pathname);
  const inRanking = pathname === '/ranking';
  const current = nav.gameItems.find((item) => item.href === '/play' || item.href === '/lobby');
  const face = (icon: string, label: string): React.ReactElement => (
    <>
      <span className="tab-pill"><Icon name={icon} size={20} /></span>
      <span>{label}</span>
    </>
  );
  return (
    <nav className="tab-bar" aria-label={t('nav.tabs')}>
      <Link href={current?.href ?? '/'} className={`tab-item${inPlay ? ' active' : ''}`} aria-current={inPlay ? 'page' : undefined}>
        {face('gamepad', t('nav.play'))}
      </Link>
      <Link href="/ranking" className={`tab-item${inRanking ? ' active' : ''}`} aria-current={inRanking ? 'page' : undefined}>
        {face('trophy', t('nav.rankingTab'))}
      </Link>
      <button type="button" className={`tab-item${(!inPlay && !inRanking) || menuOpen ? ' active' : ''}`} aria-haspopup="dialog" aria-expanded={menuOpen} onClick={onOpenMenu}>
        {face('menu', t('nav.more'))}
      </button>
    </nav>
  );
}
