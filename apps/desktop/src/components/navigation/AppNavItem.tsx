import type { FC } from 'react';
import { Icon } from '@/components/ui';

interface AppNavItemProps {
  icon: string;
  label: string;
  active: boolean;
  badge?: string | number;
  live?: boolean;
  onClick: () => void;
}

export const AppNavItem: FC<AppNavItemProps> = ({ icon, label, active, badge, live = false, onClick }) => (
  <button className={`nav-item ${active ? 'active' : ''}`} aria-current={active ? 'page' : undefined} onClick={onClick} title={label}>
    <Icon name={icon} size={16} className="nav-icon" />
    <span className="nav-text">{label}</span>
    {live && <span className="live-dot" />}
    {badge !== undefined && <span className="nav-count">{badge}</span>}
  </button>
);
